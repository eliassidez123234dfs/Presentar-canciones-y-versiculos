import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  LiveProjectionPayload,
  ProjectionFontFamily,
  WorshipItem,
} from '../types/worship';
import { BACKGROUND_PRESETS, DEFAULT_PROJECTION_STYLE } from '../data/seedLibrary';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { parseChordsFromLine } from './textAdapter';

const CANCIONES_COLLECTION = 'canciones';
const ESTADO_COLLECTION = 'estado_proyector';

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

function clampString(val: string | undefined, max: number): string {
  return String(val ?? '').slice(0, max);
}

/**
 * Loads user's songs & saved verses from Firestore `canciones` collection.
 * Always bounded with limit() and scoped by ownerId == uid for security & quota efficiency.
 */
export async function fetchCloudSongs(uid: string): Promise<WorshipItem[]> {
  try {
    const q = query(
      collection(db, CANCIONES_COLLECTION),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const items: WorshipItem[] = [];

    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const updatedMs =
        d.updatedAt && typeof d.updatedAt.toMillis === 'function'
          ? d.updatedAt.toMillis()
          : Date.now();
      items.push({
        id: docSnap.id,
        kind: d.kind === 'verse' ? 'verse' : 'song',
        number: String(d.number ?? ''),
        title: String(d.title ?? 'Sin título'),
        reference: String(d.reference ?? ''),
        author: String(d.author ?? ''),
        copyright: String(d.copyright ?? ''),
        musicalKey: String(d.musicalKey ?? ''),
        rawText: String(d.rawText ?? ''),
        adaptSettings: {
          mode:
            d.adaptMode === '3-lines' ||
            d.adaptMode === '4-lines' ||
            d.adaptMode === 'by-verse' ||
            d.adaptMode === 'by-space' ||
            d.adaptMode === 'manual'
              ? d.adaptMode
              : '2-lines',
          maxCharsPerLine:
            typeof d.maxCharsPerLine === 'number'
              ? Math.max(20, Math.min(64, d.maxCharsPerLine))
              : 38,
          ignoreOriginalBreaks: Boolean(d.ignoreOriginalBreaks),
        },
        styleOverride:
          d.backgroundId || d.fontFamily
            ? {
                ...(d.backgroundId ? { backgroundId: String(d.backgroundId) } : {}),
                ...(d.fontFamily === 'sans' ||
                d.fontFamily === 'serif' ||
                d.fontFamily === 'condensed' ||
                d.fontFamily === 'montserrat' ||
                d.fontFamily === 'playfair' ||
                d.fontFamily === 'dm-sans'
                  ? { fontFamily: d.fontFamily as ProjectionFontFamily }
                  : {}),
              }
            : undefined,
        updatedAt: updatedMs,
      });
    });

    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CANCIONES_COLLECTION);
  }
}

/**
 * Saves (creates or updates) a single song/verse inside Firestore `canciones/{id}`.
 * Explicitly guarantees all blueprint bounds and never writes images/base64 blobs.
 */
export async function upsertCloudSong(uid: string, item: WorshipItem): Promise<void> {
  const docId = sanitizeId(item.id);
  const path = `${CANCIONES_COLLECTION}/${docId}`;
  const ref = doc(db, CANCIONES_COLLECTION, docId);

  const safeFields = {
    kind: item.kind === 'verse' ? 'verse' : 'song',
    number: clampString(item.number, 16),
    title: clampString(item.title.trim() || 'Sin título', 160),
    reference: clampString(item.reference, 160),
    author: clampString(item.author, 120),
    copyright: clampString(item.copyright, 200),
    musicalKey: clampString(item.musicalKey, 16),
    rawText: clampString(item.rawText, 25000),
    adaptMode: item.adaptSettings.mode,
    maxCharsPerLine: Math.max(20, Math.min(64, Math.round(item.adaptSettings.maxCharsPerLine || 38))),
    ignoreOriginalBreaks: Boolean(item.adaptSettings.ignoreOriginalBreaks),
    ...(item.styleOverride?.backgroundId && item.styleOverride.backgroundId !== 'custom'
      ? { backgroundId: clampString(item.styleOverride.backgroundId, 64) }
      : {}),
    ...(item.styleOverride?.fontFamily
      ? { fontFamily: item.styleOverride.fontFamily }
      : {}),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        ...safeFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...safeFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSong(itemId: string): Promise<void> {
  const docId = sanitizeId(itemId);
  const path = `${CANCIONES_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, CANCIONES_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Publishes lightweight live projection state (< 2 KB, zero images/blobs)
 * to `estado_proyector/{uid}` for remote control from phone -> PC Video Beam.
 */
export async function pushRemoteProjectorState(
  uid: string,
  payload: LiveProjectionPayload
): Promise<void> {
  const path = `${ESTADO_COLLECTION}/${uid}`;
  const ref = doc(db, ESTADO_COLLECTION, uid);
  const lines = (payload.slide?.lines ?? [])
    .slice(0, 10)
    .map((l) => clampString(l.raw || l.plain, 400));

  const safeBgId =
    payload.style.backgroundId && payload.style.backgroundId !== 'custom'
      ? payload.style.backgroundId
      : DEFAULT_PROJECTION_STYLE.backgroundId;

  const data = {
    ownerId: uid,
    slideLabel: clampString(payload.slide?.label ?? '', 32),
    lines,
    itemTitle: clampString(payload.itemTitle, 160),
    itemReference: clampString(payload.itemReference, 160),
    itemKind: payload.itemKind,
    backgroundId: clampString(safeBgId, 64),
    fontFamily: payload.style.fontFamily,
    fontSizeScale: Math.max(0.5, Math.min(2.0, payload.style.fontSizeScale || 1)),
    textAlign: payload.style.textAlign,
    verticalAlign: payload.style.verticalAlign,
    showChords: Boolean(payload.style.showChords),
    showReference: Boolean(payload.style.showReference),
    blackout: Boolean(payload.blackout),
    clearText: Boolean(payload.clearText),
    showLogo: Boolean(payload.showLogo),
    logoText: clampString(payload.logoText, 80),
    slideIndex: Math.max(0, Math.min(5000, Math.round(payload.slideIndex || 0))),
    totalSlides: Math.max(0, Math.min(5000, Math.round(payload.totalSlides || 0))),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Subscribes to `estado_proyector/{uid}` in real time so a PC connected to the Video Beam
 * updates instantly whenever the operator presses Next/Prev/Blackout from their phone.
 */
export function subscribeRemoteProjectorState(
  uid: string,
  onPayload: (payload: LiveProjectionPayload) => void
): Unsubscribe {
  const path = `${ESTADO_COLLECTION}/${uid}`;
  return onSnapshot(
    doc(db, ESTADO_COLLECTION, uid),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const d = snapshot.data();
      const preset =
        BACKGROUND_PRESETS.find((b) => b.id === d.backgroundId) ?? BACKGROUND_PRESETS[0];
      const rawLines = Array.isArray(d.lines) ? d.lines.map(String) : [];

      onPayload({
        slide:
          rawLines.length > 0
            ? {
                id: `remote-${d.slideIndex ?? 0}`,
                label: String(d.slideLabel ?? ''),
                lines: rawLines.map((line) => parseChordsFromLine(line)),
              }
            : null,
        itemTitle: String(d.itemTitle ?? ''),
        itemReference: String(d.itemReference ?? ''),
        itemKind:
          d.itemKind === 'verse' || d.itemKind === 'presentation' ? d.itemKind : 'song',
        style: {
          ...DEFAULT_PROJECTION_STYLE,
          backgroundId: preset.id,
          scrimOpacity: preset.defaultScrim,
          fontFamily:
            d.fontFamily === 'serif' ||
            d.fontFamily === 'condensed' ||
            d.fontFamily === 'montserrat' ||
            d.fontFamily === 'playfair' ||
            d.fontFamily === 'dm-sans'
              ? d.fontFamily
              : 'sans',
          fontSizeScale:
            typeof d.fontSizeScale === 'number' ? d.fontSizeScale : 1,
          textAlign: d.textAlign === 'left' ? 'left' : 'center',
          verticalAlign:
            d.verticalAlign === 'top' || d.verticalAlign === 'bottom'
              ? d.verticalAlign
              : 'center',
          showChords: Boolean(d.showChords),
          showReference: d.showReference !== false,
        },
        backgroundUrl: preset.value,
        backgroundKind: preset.kind,
        blackout: Boolean(d.blackout),
        clearText: Boolean(d.clearText),
        showLogo: Boolean(d.showLogo),
        logoText: String(d.logoText ?? 'LumenCulto'),
        slideIndex: typeof d.slideIndex === 'number' ? d.slideIndex : 0,
        totalSlides: typeof d.totalSlides === 'number' ? d.totalSlides : 0,
        updatedAt: Date.now(),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}
