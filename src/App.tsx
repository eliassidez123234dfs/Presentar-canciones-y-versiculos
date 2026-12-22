/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  EyeOff,
  FileUp,
  Monitor,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  AgendaEntry,
  BibleBook,
  BibleChapter,
  BibleVersion,
  ItemKind,
  LineAdaptMode,
  LiveProjectionPayload,
  PresentationDeck,
  ProjectionStyle,
  Slide,
  VideoMediaItem,
  WorshipItem,
} from './types/worship';
import {
  BACKGROUND_PRESETS,
  DEFAULT_PROJECTION_STYLE,
  SEED_LIBRARY,
} from './data/seedLibrary';
import {
  adaptTextToSlides,
  mergeSlideWithNext,
  slidesToManualRawText,
  splitSlideAtLine,
} from './utils/textAdapter';
import {
  createSyncChannel,
  publishSyncMessage,
  subscribeSyncMessages,
} from './utils/broadcastSync';
import {
  deleteBibleVersion,
  hydrateFromIndexedDb,
  saveAppState,
  saveBibleVersion,
  saveLibraryItems,
} from './utils/indexedDb';
import { SAMPLE_BIBLE } from './utils/bibleParser';
import { formatChapterAsRawText } from './utils/bibleSearch';
import {
  loadImageSequencePresentation,
  loadPdfPresentation,
  revokeDeckUrls,
} from './utils/pdfLoader';
import {
  auth,
  signInWithGoogle,
  signOutFirebase,
  testConnection,
} from './lib/firebase';
import {
  deleteCloudSong,
  fetchCloudSongs,
  pushRemoteProjectorState,
  upsertCloudSong,
} from './utils/firestoreSync';
import { LibraryPanel } from './components/LibraryPanel';
import { EditorPanel } from './components/EditorPanel';
import { BiblePanel } from './components/BiblePanel';
import { PresentationPanel } from './components/PresentationPanel';
import { TypographyPanel } from './components/TypographyPanel';
import { SlideListPanel } from './components/SlideListPanel';
import { PasteModal } from './components/PasteModal';
import { ProjectorWindow } from './components/ProjectorWindow';
import { SlideCanvas } from './components/SlideCanvas';
import { VideoBeamModal } from './components/VideoBeamModal';
import { ResizeHandle } from './components/ResizeHandle';

type WorkspaceView = 'studio' | 'bibles' | 'typography' | 'presentations';
type MobilePane = 'library' | 'editor' | 'slides' | 'bibles' | 'typography' | 'presentations';

interface PanelLayout {
  leftWidth: number;
  rightWidth: number;
  agendaHeightPct: number;
  previewHeightPx: number;
}

const DEFAULT_LAYOUT: PanelLayout = {
  leftWidth: 292,
  rightWidth: 340,
  agendaHeightPct: 38,
  previewHeightPx: 176,
};

const LAYOUT_STORAGE_KEY = 'lumenculto_layout_v1';

function loadSavedLayout(): PanelLayout {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<PanelLayout>;
    return {
      leftWidth:
        typeof parsed.leftWidth === 'number'
          ? Math.max(220, Math.min(480, parsed.leftWidth))
          : DEFAULT_LAYOUT.leftWidth,
      rightWidth:
        typeof parsed.rightWidth === 'number'
          ? Math.max(240, Math.min(540, parsed.rightWidth))
          : DEFAULT_LAYOUT.rightWidth,
      agendaHeightPct:
        typeof parsed.agendaHeightPct === 'number'
          ? Math.max(18, Math.min(72, parsed.agendaHeightPct))
          : DEFAULT_LAYOUT.agendaHeightPct,
      previewHeightPx:
        typeof parsed.previewHeightPx === 'number'
          ? Math.max(120, Math.min(360, parsed.previewHeightPx))
          : DEFAULT_LAYOUT.previewHeightPx,
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function resolveBackground(style: ProjectionStyle): {
  url: string;
  kind: 'image' | 'solid';
} {
  if (style.backgroundId === 'custom' && style.customBackgroundUrl) {
    return { url: style.customBackgroundUrl, kind: 'image' };
  }
  const preset =
    BACKGROUND_PRESETS.find((b) => b.id === style.backgroundId) ?? BACKGROUND_PRESETS[0];
  return { url: preset.value, kind: preset.kind };
}

const DEFAULT_AGENDA: AgendaEntry[] = [
  { id: 'ag-1', itemId: 'song-101' },
  { id: 'ag-2', itemId: 'verse-sal23' },
  { id: 'ag-3', itemId: 'song-105' },
];

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#0B0E13] text-[#F1F3F6] p-6 text-center gap-3">
          <h1 className="text-lg font-semibold">Ocurrió un error inesperado</h1>
          <p className="text-xs text-[#9BA6B8] max-w-md break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] cursor-pointer"
          >
            Recargar aplicación
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function StudioApp() {
  const [hydrated, setHydrated] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('studio');
  const [mobilePane, setMobilePane] = useState<MobilePane>('editor');
  const [layout, setLayout] = useState<PanelLayout>(loadSavedLayout);

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // Ignore storage errors
    }
  }, [layout]);

  const handleResizeLeft = useCallback((delta: number) => {
    setLayout((prev) => ({
      ...prev,
      leftWidth: Math.max(220, Math.min(480, prev.leftWidth + delta)),
    }));
  }, []);

  const handleResizeRight = useCallback((delta: number) => {
    setLayout((prev) => ({
      ...prev,
      rightWidth: Math.max(240, Math.min(540, prev.rightWidth - delta)),
    }));
  }, []);

  const handleResizeAgendaPct = useCallback((deltaPx: number) => {
    const refHeight = Math.max(480, window.innerHeight - 60);
    const deltaPct = (deltaPx / refHeight) * 100;
    setLayout((prev) => ({
      ...prev,
      agendaHeightPct: Math.max(18, Math.min(72, prev.agendaHeightPct + deltaPct)),
    }));
  }, []);

  const handleResizePreviewHeight = useCallback((deltaPx: number) => {
    setLayout((prev) => ({
      ...prev,
      previewHeightPx: Math.max(120, Math.min(360, prev.previewHeightPx - deltaPx)),
    }));
  }, []);

  const [user, setUser] = useState<User | null>(null);
  const [cloudSongsCount, setCloudSongsCount] = useState(0);
  const [remoteSyncEnabled, setRemoteSyncEnabled] = useState(false);

  const [items, setItems] = useState<WorshipItem[]>(SEED_LIBRARY);
  const [agenda, setAgenda] = useState<AgendaEntry[]>(DEFAULT_AGENDA);
  const [globalStyle, setGlobalStyle] = useState<ProjectionStyle>(DEFAULT_PROJECTION_STYLE);
  const [logoText, setLogoText] = useState<string>('LumenCulto');

  const [importedBibles, setImportedBibles] = useState<BibleVersion[]>([]);
  const [selectedBibleId, setSelectedBibleId] = useState<string>(SAMPLE_BIBLE.id);

  // Temporary session-only presentations & videos (URL.createObjectURL — zero Firebase Storage)
  const [presentationDecks, setPresentationDecks] = useState<PresentationDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [liveDeckId, setLiveDeckId] = useState<string | null>(null);
  const [liveMediaSlideIndex, setLiveMediaSlideIndex] = useState(0);

  const [videos, setVideos] = useState<VideoMediaItem[]>([]);
  const [liveVideoId, setLiveVideoId] = useState<string | null>(null);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [videoLoop, setVideoLoop] = useState(false);
  const [videoSeekTime, setVideoSeekTime] = useState(0);
  const [videoSeekNonce, setVideoSeekNonce] = useState(0);

  const [liveMode, setLiveMode] = useState<'item' | 'presentation' | 'quick-verse' | 'video'>('item');

  const [quickVerse, setQuickVerse] = useState<{
    reference: string;
    text: string;
    versionAbbrev: string;
    mode: LineAdaptMode;
  } | null>(null);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(SEED_LIBRARY[0].id);
  const [liveItemId, setLiveItemId] = useState<string | null>(SEED_LIBRARY[0].id);
  const [liveSlideIndex, setLiveSlideIndex] = useState(0);

  const [blackout, setBlackout] = useState(false);
  const [clearText, setClearText] = useState(false);
  const [showLogo, setShowLogo] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [frozenPayload, setFrozenPayload] = useState<LiveProjectionPayload | null>(null);

  const [projectorConnected, setProjectorConnected] = useState(false);
  const [beamModalOpen, setBeamModalOpen] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteDefaultKind, setPasteDefaultKind] = useState<ItemKind>('song');
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [inAppFullscreen, setInAppFullscreen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const importBackupRef = useRef<HTMLInputElement | null>(null);
  const importTxtRef = useRef<HTMLInputElement | null>(null);
  const saveTimersRef = useRef<Map<string, number>>(new Map());
  const decksRef = useRef<PresentationDeck[]>([]);
  decksRef.current = presentationDecks;
  const videosRef = useRef<VideoMediaItem[]>([]);
  videosRef.current = videos;

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  // Validate Firestore connectivity once at startup
  useEffect(() => {
    void testConnection();
  }, []);

  // Clean up temporary Object URLs when unmounting
  useEffect(() => {
    return () => {
      for (const deck of decksRef.current) {
        revokeDeckUrls(deck);
      }
      for (const video of videosRef.current) {
        URL.revokeObjectURL(video.objectUrl);
      }
      for (const timer of saveTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  // Hydrate persistent state from IndexedDB (with automatic legacy migration)
  useEffect(() => {
    let active = true;
    hydrateFromIndexedDb().then((data) => {
      if (!active) return;
      if (data.items && data.items.length > 0) {
        setItems(data.items);
        setSelectedItemId(data.items[0].id);
        setLiveItemId(data.items[0].id);
      }
      if (data.agenda) setAgenda(data.agenda);
      if (data.globalStyle) setGlobalStyle(data.globalStyle);
      if (data.logoText) setLogoText(data.logoText);
      if (data.bibles && data.bibles.length > 0) {
        setImportedBibles(data.bibles);
        setSelectedBibleId(data.bibles[0].id);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth state + one-time bounded cloud fetch of `canciones`
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser || !currentUser.emailVerified) {
        setCloudSongsCount(0);
        setRemoteSyncEnabled(false);
        return;
      }
      try {
        const cloudItems = await fetchCloudSongs(currentUser.uid);
        setCloudSongsCount(cloudItems.length);
        if (cloudItems.length > 0) {
          setItems((prev) => {
            const byId = new Map<string, WorshipItem>();
            for (const p of prev) byId.set(p.id, p);
            for (const c of cloudItems) {
              const local = byId.get(c.id);
              if (!local || c.updatedAt >= local.updatedAt) {
                byId.set(c.id, c);
              }
            }
            return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
          });
        }
      } catch {
        showToast('No se pudieron cargar canciones desde Firestore');
      }
    });
    return unsubscribe;
  }, [showToast]);

  // Persist changes to IndexedDB after initial hydration
  useEffect(() => {
    if (!hydrated) return;
    void saveLibraryItems(items);
  }, [items, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveAppState('agenda', agenda);
  }, [agenda, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveAppState('globalStyle', globalStyle);
  }, [globalStyle, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveAppState('logoText', logoText);
  }, [logoText, hydrated]);

  const scheduleCloudSave = useCallback(
    (item: WorshipItem) => {
      if (!user || !user.emailVerified) return;
      const existingTimer = saveTimersRef.current.get(item.id);
      if (existingTimer) window.clearTimeout(existingTimer);
      const timer = window.setTimeout(async () => {
        saveTimersRef.current.delete(item.id);
        try {
          await upsertCloudSong(user.uid, item);
          setCloudSongsCount((c) => Math.max(c, 1));
        } catch {
          showToast('Error al respaldar en Firestore');
        }
      }, 1200);
      saveTimersRef.current.set(item.id, timer);
    },
    [user, showToast]
  );

  const allBibles = useMemo(
    () => [...importedBibles, SAMPLE_BIBLE],
    [importedBibles]
  );

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  );

  const selectedSlides = useMemo(
    () =>
      selectedItem
        ? adaptTextToSlides(selectedItem.rawText, selectedItem.adaptSettings, selectedItem.id)
        : [],
    [selectedItem]
  );

  const quickVerseSlides = useMemo(
    () =>
      quickVerse
        ? adaptTextToSlides(
            quickVerse.text,
            {
              mode: quickVerse.mode,
              maxCharsPerLine: 40,
              ignoreOriginalBreaks: true,
            },
            'qv'
          )
        : [],
    [quickVerse]
  );

  const liveItem = useMemo(
    () => items.find((i) => i.id === liveItemId) ?? selectedItem,
    [items, liveItemId, selectedItem]
  );

  const liveDeck = useMemo(
    () => presentationDecks.find((d) => d.id === liveDeckId) ?? null,
    [presentationDecks, liveDeckId]
  );

  const activeDeck = useMemo(
    () => presentationDecks.find((d) => d.id === activeDeckId) ?? presentationDecks[0] ?? null,
    [presentationDecks, activeDeckId]
  );

  const liveItemSlides = useMemo(
    () =>
      liveItem
        ? adaptTextToSlides(liveItem.rawText, liveItem.adaptSettings, liveItem.id)
        : [],
    [liveItem]
  );

  const panelSlides =
    workspaceView === 'bibles' && liveMode === 'quick-verse' && quickVerseSlides.length > 0
      ? quickVerseSlides
      : selectedSlides;

  const liveVideo = useMemo(
    () => videos.find((v) => v.id === liveVideoId) ?? null,
    [videos, liveVideoId]
  );

  const currentLivePayload: LiveProjectionPayload = useMemo(() => {
    if (liveMode === 'video' && liveVideo) {
      return {
        slide: null,
        mediaVideoUrl: liveVideo.objectUrl,
        videoPlaying,
        videoMuted,
        videoLoop,
        videoSeekTime,
        videoSeekNonce,
        itemTitle: liveVideo.name,
        itemReference: liveVideo.name,
        itemKind: 'video',
        style: globalStyle,
        backgroundUrl: '#000000',
        backgroundKind: 'solid',
        blackout,
        clearText,
        showLogo,
        logoText,
        slideIndex: 0,
        totalSlides: 1,
        updatedAt: Date.now(),
      };
    }

    if (liveMode === 'presentation' && liveDeck && liveDeck.slides.length > 0) {
      const idx = Math.min(liveMediaSlideIndex, liveDeck.slides.length - 1);
      const slide = liveDeck.slides[idx];
      return {
        slide: null,
        mediaImageUrl: slide.imageUrl,
        itemTitle: liveDeck.name,
        itemReference: `${liveDeck.name} · ${slide.label}`,
        itemKind: 'presentation',
        style: globalStyle,
        backgroundUrl: '#000000',
        backgroundKind: 'solid',
        blackout,
        clearText,
        showLogo,
        logoText,
        slideIndex: idx,
        totalSlides: liveDeck.slides.length,
        updatedAt: Date.now(),
      };
    }

    if (liveMode === 'quick-verse' && quickVerse && quickVerseSlides.length > 0) {
      const idx = Math.min(liveSlideIndex, quickVerseSlides.length - 1);
      const bibleStyle: ProjectionStyle = {
        ...globalStyle,
        showChords: false,
      };
      const bg = resolveBackground(bibleStyle);
      return {
        slide: quickVerseSlides[idx],
        itemTitle: quickVerse.reference,
        itemReference: quickVerse.versionAbbrev
          ? `${quickVerse.reference} · ${quickVerse.versionAbbrev}`
          : quickVerse.reference,
        itemKind: 'verse',
        style: bibleStyle,
        backgroundUrl: bg.url,
        backgroundKind: bg.kind,
        blackout,
        clearText,
        showLogo,
        logoText,
        slideIndex: idx,
        totalSlides: quickVerseSlides.length,
        updatedAt: Date.now(),
      };
    }

    const safeIdx =
      liveItemSlides.length === 0 ? 0 : Math.min(liveSlideIndex, liveItemSlides.length - 1);
    const effectiveStyle: ProjectionStyle = {
      ...globalStyle,
      ...(liveItem?.styleOverride ?? {}),
    };
    const bg = resolveBackground(effectiveStyle);
    return {
      slide: liveItemSlides[safeIdx] ?? null,
      itemTitle: liveItem?.title ?? '',
      itemReference: liveItem?.reference || liveItem?.title || '',
      itemKind: liveItem?.kind ?? 'song',
      style: effectiveStyle,
      backgroundUrl: bg.url,
      backgroundKind: bg.kind,
      blackout,
      clearText,
      showLogo,
      logoText,
      slideIndex: safeIdx,
      totalSlides: liveItemSlides.length,
      updatedAt: Date.now(),
    };
  }, [
    liveMode,
    liveVideo,
    videoPlaying,
    videoMuted,
    videoLoop,
    videoSeekTime,
    videoSeekNonce,
    liveDeck,
    liveMediaSlideIndex,
    quickVerse,
    quickVerseSlides,
    globalStyle,
    liveItem,
    liveItemSlides,
    liveSlideIndex,
    blackout,
    clearText,
    showLogo,
    logoText,
  ]);

  const emittedPayload = frozen && frozenPayload ? frozenPayload : currentLivePayload;
  const emittedPayloadRef = useRef(emittedPayload);
  emittedPayloadRef.current = emittedPayload;

  // Local BroadcastChannel sync (same PC, zero quota)
  useEffect(() => {
    const channel = createSyncChannel();
    channelRef.current = channel;

    const unsubscribe = subscribeSyncMessages(channel, (message) => {
      if (
        message.type === 'PROJECTOR_READY' ||
        message.type === 'PROJECTOR_PONG' ||
        message.type === 'REQUEST_STATE'
      ) {
        setProjectorConnected(true);
        publishSyncMessage(channel, {
          type: 'STATE_UPDATE',
          payload: emittedPayloadRef.current,
        });
      } else if (message.type === 'PROJECTOR_CLOSED') {
        setProjectorConnected(false);
      }
    });

    publishSyncMessage(channel, { type: 'PROJECTOR_PING' });

    return () => {
      unsubscribe();
      channel?.close();
    };
  }, []);

  useEffect(() => {
    publishSyncMessage(channelRef.current, {
      type: 'STATE_UPDATE',
      payload: emittedPayload,
    });
  }, [emittedPayload]);

  // Optional lightweight Firestore remote sync (`estado_proyector/{uid}`)
  // Skips temporary local blob URLs so PDFs & videos never consume Firestore quota or storage.
  useEffect(() => {
    if (!remoteSyncEnabled || !user || !user.emailVerified) return;
    if (emittedPayload.mediaImageUrl?.startsWith('blob:')) return;
    if (emittedPayload.mediaVideoUrl?.startsWith('blob:')) return;
    if (emittedPayload.itemKind === 'video') return;

    const timer = window.setTimeout(() => {
      void pushRemoteProjectorState(user.uid, emittedPayload).catch(() => {
        showToast('No se pudo actualizar el control remoto en Firestore');
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [
    remoteSyncEnabled,
    user,
    emittedPayload.slideIndex,
    emittedPayload.totalSlides,
    emittedPayload.itemTitle,
    emittedPayload.slide?.label,
    emittedPayload.blackout,
    emittedPayload.clearText,
    emittedPayload.showLogo,
    emittedPayload.logoText,
    emittedPayload.style.backgroundId,
    emittedPayload.style.fontFamily,
    emittedPayload.style.verticalAlign,
    emittedPayload.style.showChords,
    emittedPayload.style.fontSizeScale,
    emittedPayload.mediaImageUrl,
    emittedPayload.mediaVideoUrl,
    showToast,
  ]);

  const handleSelectItem = (itemId: string) => {
    setSelectedItemId(itemId);
    setWorkspaceView('studio');
    setMobilePane('editor');
  };

  const handleSelectSlide = useCallback(
    (index: number) => {
      if (workspaceView === 'bibles' && liveMode === 'quick-verse' && quickVerseSlides.length > 0) {
        setLiveSlideIndex(index);
        setShowLogo(false);
        setClearText(false);
        return;
      }
      if (!selectedItem) return;
      setLiveMode('item');
      setLiveItemId(selectedItem.id);
      setLiveSlideIndex(index);
      setShowLogo(false);
      setClearText(false);
    },
    [workspaceView, liveMode, quickVerseSlides.length, selectedItem]
  );

  const handlePrevSlide = useCallback(() => {
    if (liveMode === 'presentation' && liveDeck) {
      setLiveMediaSlideIndex((i) => Math.max(0, i - 1));
      setShowLogo(false);
      return;
    }
    if (liveMode === 'quick-verse' && quickVerseSlides.length > 0) {
      setLiveSlideIndex((i) => Math.max(0, i - 1));
      setShowLogo(false);
      return;
    }
    if (selectedSlides.length === 0) return;
    if (liveMode !== 'item' || liveItemId !== selectedItemId) {
      handleSelectSlide(0);
      return;
    }
    setLiveSlideIndex((i) => Math.max(0, i - 1));
    setShowLogo(false);
  }, [
    liveMode,
    liveDeck,
    quickVerseSlides.length,
    selectedSlides.length,
    liveItemId,
    selectedItemId,
    handleSelectSlide,
  ]);

  const handleNextSlide = useCallback(() => {
    if (liveMode === 'presentation' && liveDeck) {
      setLiveMediaSlideIndex((i) => Math.min(liveDeck.slides.length - 1, i + 1));
      setShowLogo(false);
      return;
    }
    if (liveMode === 'quick-verse' && quickVerseSlides.length > 0) {
      setLiveSlideIndex((i) => Math.min(quickVerseSlides.length - 1, i + 1));
      setShowLogo(false);
      return;
    }
    if (selectedSlides.length === 0) return;
    if (liveMode !== 'item' || liveItemId !== selectedItemId) {
      handleSelectSlide(0);
      return;
    }
    setLiveSlideIndex((i) => Math.min(selectedSlides.length - 1, i + 1));
    setShowLogo(false);
  }, [
    liveMode,
    liveDeck,
    quickVerseSlides.length,
    selectedSlides.length,
    liveItemId,
    selectedItemId,
    handleSelectSlide,
  ]);

  const handleToggleFreeze = useCallback(() => {
    setFrozen((prev) => {
      if (!prev) {
        setFrozenPayload(currentLivePayload);
        return true;
      }
      setFrozenPayload(null);
      return false;
    });
  }, [currentLivePayload]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (event.key === 'Escape') {
        setInAppFullscreen(false);
        setBeamModalOpen(false);
        setPasteModalOpen(false);
        setBackupModalOpen(false);
        return;
      }

      if (isTyping || pasteModalOpen || beamModalOpen || backupModalOpen) return;

      if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === ' ') {
        event.preventDefault();
        handleNextSlide();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        handlePrevSlide();
      } else if (event.key.toLowerCase() === 'b') {
        setBlackout((v) => !v);
      } else if (event.key.toLowerCase() === 'c') {
        setClearText((v) => !v);
      } else if (event.key.toLowerCase() === 'f') {
        handleToggleFreeze();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleNextSlide,
    handlePrevSlide,
    handleToggleFreeze,
    pasteModalOpen,
    beamModalOpen,
    backupModalOpen,
  ]);

  const handleUpdateItem = (updated: WorshipItem) => {
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
    scheduleCloudSave(updated);
  };

  const handleCreateItem = (kind: ItemKind) => {
    const existingOfKind = items.filter((i) => i.kind === kind).length;
    const newId = `${kind}-${Date.now()}`;
    const newItem: WorshipItem = {
      id: newId,
      kind,
      number: String(kind === 'song' ? 101 + existingOfKind : existingOfKind + 1).padStart(
        3,
        '0'
      ),
      title: kind === 'song' ? 'Nueva canción' : 'Nuevo versículo',
      reference: '',
      author: '',
      copyright: '',
      musicalKey: '',
      rawText: '',
      adaptSettings: {
        mode: '2-lines',
        maxCharsPerLine: 38,
        ignoreOriginalBreaks: true,
      },
      updatedAt: Date.now(),
    };
    setItems((prev) => [newItem, ...prev]);
    setSelectedItemId(newId);
    setLiveItemId(newId);
    setLiveMode('item');
    setLiveSlideIndex(0);
    setWorkspaceView('studio');
    setMobilePane('editor');
    scheduleCloudSave(newItem);
    showToast(kind === 'song' ? 'Nueva canción creada' : 'Nuevo versículo creado');
  };

  const handleCreateFromPaste = (
    title: string,
    kind: ItemKind,
    rawText: string,
    mode: LineAdaptMode,
    maxChars: number
  ) => {
    const existingOfKind = items.filter((i) => i.kind === kind).length;
    const newId = `${kind}-${Date.now()}`;
    const newItem: WorshipItem = {
      id: newId,
      kind,
      number: String(kind === 'song' ? 101 + existingOfKind : existingOfKind + 1).padStart(
        3,
        '0'
      ),
      title,
      reference: title,
      author: '',
      copyright: '',
      musicalKey: '',
      rawText,
      adaptSettings: {
        mode,
        maxCharsPerLine: maxChars,
        ignoreOriginalBreaks: true,
      },
      updatedAt: Date.now(),
    };
    setItems((prev) => [newItem, ...prev]);
    setSelectedItemId(newId);
    setLiveItemId(newId);
    setLiveMode('item');
    setLiveSlideIndex(0);
    setWorkspaceView('studio');
    setMobilePane('slides');
    setAgenda((prev) => [...prev, { id: `ag-${Date.now()}`, itemId: newId }]);
    scheduleCloudSave(newItem);
    showToast('Texto adaptado y agregado a la agenda');
  };

  const handleApplyPasteToCurrent = (
    rawText: string,
    mode: LineAdaptMode,
    maxChars: number
  ) => {
    if (!selectedItem) return;
    handleUpdateItem({
      ...selectedItem,
      rawText,
      adaptSettings: {
        mode,
        maxCharsPerLine: maxChars,
        ignoreOriginalBreaks: true,
      },
      updatedAt: Date.now(),
    });
    setLiveMode('item');
    setLiveSlideIndex(0);
    setWorkspaceView('studio');
    showToast('Texto adaptado en el elemento actual');
  };

  const handleDuplicateItem = (item: WorshipItem) => {
    const copyId = `${item.kind}-${Date.now()}`;
    const copy: WorshipItem = {
      ...item,
      id: copyId,
      title: `${item.title} (Copia)`,
      updatedAt: Date.now(),
    };
    setItems((prev) => [copy, ...prev]);
    setSelectedItemId(copyId);
    scheduleCloudSave(copy);
    showToast('Elemento duplicado');
  };

  const handleDeleteItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    setAgenda((prev) => prev.filter((ag) => ag.itemId !== itemId));
    if (user && user.emailVerified) {
      void deleteCloudSong(itemId).catch(() => {});
    }
    if (selectedItemId === itemId) {
      const remaining = items.filter((it) => it.id !== itemId);
      setSelectedItemId(remaining[0]?.id ?? null);
    }
    if (liveItemId === itemId) {
      setLiveItemId(null);
      setLiveSlideIndex(0);
    }
    showToast('Elemento eliminado');
  };

  const handleAddToAgenda = (itemId: string) => {
    setAgenda((prev) => {
      if (prev.some((e) => e.itemId === itemId)) return prev;
      return [
        ...prev,
        { id: `ag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, itemId },
      ];
    });
    showToast('Agregado a la agenda');
  };

  const handleRemoveFromAgenda = (entryId: string) => {
    setAgenda((prev) => prev.filter((e) => e.id !== entryId));
  };

  const handleMoveAgendaEntry = (entryId: string, direction: 'up' | 'down') => {
    setAgenda((prev) => {
      const idx = prev.findIndex((e) => e.id === entryId);
      if (idx < 0) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const applyManualSlides = (nextSlides: Slide[], message: string) => {
    if (!selectedItem) return;
    handleUpdateItem({
      ...selectedItem,
      rawText: slidesToManualRawText(nextSlides),
      adaptSettings: {
        ...selectedItem.adaptSettings,
        mode: 'manual',
        ignoreOriginalBreaks: false,
      },
      updatedAt: Date.now(),
    });
    showToast(message);
  };

  const handleSplitSlideAtLine = (slideId: string, lineIndex: number) => {
    const nextSlides = splitSlideAtLine(selectedSlides, slideId, lineIndex);
    applyManualSlides(nextSlides, 'Diapositiva dividida manualmente');
  };

  const handleMergeSlideWithNext = (slideId: string) => {
    const nextSlides = mergeSlideWithNext(selectedSlides, slideId);
    applyManualSlides(nextSlides, 'Diapositivas unidas');
  };

  // Auth & manual cloud sync
  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Sesión iniciada con Google');
    } catch {
      showToast('No se pudo iniciar sesión');
    }
  };

  const handleSignOut = async () => {
    try {
      setRemoteSyncEnabled(false);
      await signOutFirebase();
      showToast('Sesión cerrada');
    } catch {
      showToast('Error al cerrar sesión');
    }
  };

  const handleUploadLocalSongsToCloud = async () => {
    if (!user || !user.emailVerified) return;
    const toSync = items.slice(0, 50);
    let synced = 0;
    try {
      for (const item of toSync) {
        await upsertCloudSong(user.uid, item);
        synced += 1;
      }
      setCloudSongsCount(synced);
      showToast(`${synced} canciones sincronizadas con Firestore`);
    } catch {
      showToast('Error al sincronizar canciones con Firestore');
    }
  };

  // Bible handlers (IndexedDB local cache)
  const handleImportBible = async (bible: BibleVersion) => {
    await saveBibleVersion(bible);
    setImportedBibles((prev) => [bible, ...prev]);
  };

  const handleDeleteBible = async (bibleId: string) => {
    await deleteBibleVersion(bibleId);
    setImportedBibles((prev) => prev.filter((b) => b.id !== bibleId));
    setSelectedBibleId(SAMPLE_BIBLE.id);
    showToast('Versión de Biblia eliminada');
  };

  const handleProjectBibleVerse = (
    reference: string,
    text: string,
    versionAbbrev: string,
    mode: LineAdaptMode
  ) => {
    setQuickVerse({ reference, text, versionAbbrev, mode });
    setLiveMode('quick-verse');
    setLiveSlideIndex(0);
    setShowLogo(false);
    setClearText(false);
    showToast(`Proyectando ${reference}`);
  };

  const handleSaveVerseToLibrary = (
    reference: string,
    text: string,
    versionAbbrev: string,
    addToAgenda: boolean
  ) => {
    const existingCount = items.filter((i) => i.kind === 'verse').length;
    const newId = `verse-${Date.now()}`;
    const newItem: WorshipItem = {
      id: newId,
      kind: 'verse',
      number: String(existingCount + 1).padStart(3, '0'),
      title: reference,
      reference: versionAbbrev ? `${reference} · ${versionAbbrev}` : reference,
      author: '',
      copyright: versionAbbrev,
      musicalKey: '',
      rawText: text,
      adaptSettings: {
        mode: '2-lines',
        maxCharsPerLine: 40,
        ignoreOriginalBreaks: true,
      },
      styleOverride: {
        fontFamily: 'serif',
        backgroundId: 'midnight-sky',
      },
      updatedAt: Date.now(),
    };
    setItems((prev) => [newItem, ...prev]);
    scheduleCloudSave(newItem);
    if (addToAgenda) {
      setAgenda((prev) => [...prev, { id: `ag-${Date.now()}`, itemId: newId }]);
    }
    showToast(`${reference} guardado y agregado a la agenda`);
  };

  const handleLoadBiblePassage = (
    bible: BibleVersion,
    book: BibleBook,
    chapter: BibleChapter,
    verseStart?: number,
    verseEnd?: number,
    modeOverride?: LineAdaptMode
  ) => {
    const endV = verseEnd ?? verseStart;
    const refLabel = verseStart
      ? endV && endV > verseStart
        ? `${book.name} ${chapter.number}:${verseStart}-${endV}`
        : `${book.name} ${chapter.number}:${verseStart}`
      : `${book.name} ${chapter.number}`;

    const chosenMode: LineAdaptMode =
      modeOverride ?? (globalStyle.autoOverflowSplit !== false ? '2-lines' : 'manual');
    const rawText = formatChapterAsRawText(
      chapter,
      verseStart,
      endV,
      chosenMode === 'by-space' ? '\n\n' : '\n'
    );

    const newId = `passage-${Date.now()}`;
    const existingCount = items.filter((i) => i.kind === 'verse').length;
    const newItem: WorshipItem = {
      id: newId,
      kind: 'verse',
      number: String(existingCount + 1).padStart(3, '0'),
      title: refLabel,
      reference: `${refLabel} · ${bible.abbrev}`,
      author: book.name,
      copyright: bible.abbrev,
      musicalKey: '',
      rawText,
      adaptSettings: {
        mode: chosenMode,
        maxCharsPerLine: 40,
        ignoreOriginalBreaks: true,
      },
      updatedAt: Date.now(),
    };

    setItems((prev) => [newItem, ...prev]);
    setSelectedItemId(newId);
    setLiveItemId(newId);
    setLiveMode('item');
    setLiveSlideIndex(0);
    setShowLogo(false);
    setClearText(false);
    setWorkspaceView('studio');
    setMobilePane('editor');
    showToast(`${refLabel} (${bible.abbrev}) cargado en Editor y Diapositivas`);
  };

  // Temporary video handlers (session-only URL.createObjectURL memory)
  const handleAddVideoFile = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const videoId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanName = file.name.replace(/\.[^.]+$/, '');
    const newVideo: VideoMediaItem = {
      id: videoId,
      name: cleanName || 'Video',
      objectUrl,
      createdAt: Date.now(),
    };
    setVideos((prev) => [newVideo, ...prev]);
    setAgenda((prev) => [
      ...prev,
      { id: `ag-vid-${Date.now()}`, itemId: videoId, kind: 'video' },
    ]);
    setLiveVideoId(videoId);
    setLiveMode('video');
    setVideoPlaying(true);
    setShowLogo(false);
    setClearText(false);
    setBlackout(false);
    showToast(`Video "${newVideo.name}" agregado a la agenda`);
  };

  const handleSelectVideoInAgenda = (videoId: string) => {
    setLiveVideoId(videoId);
    setLiveMode('video');
    setVideoPlaying(true);
    setVideoSeekTime(0);
    setVideoSeekNonce((n) => n + 1);
    setShowLogo(false);
    setClearText(false);
    setBlackout(false);
  };

  const handleRemoveVideo = (videoId: string) => {
    const found = videos.find((v) => v.id === videoId);
    if (found) URL.revokeObjectURL(found.objectUrl);
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
    setAgenda((prev) => prev.filter((e) => !(e.kind === 'video' && e.itemId === videoId)));
    if (liveVideoId === videoId) {
      setLiveVideoId(null);
      setVideoPlaying(false);
      setLiveMode('item');
    }
    showToast('Video quitado de la agenda');
  };

  const handleApplyStyleToAllItems = () => {
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        styleOverride: it.styleOverride?.backgroundId
          ? { backgroundId: it.styleOverride.backgroundId }
          : undefined,
      }))
    );
    showToast('Tipografía aplicada a todas las canciones y versículos');
  };

  // Presentation decks (temporary URL.createObjectURL memory only)
  const handleAddPresentationDeck = (deck: PresentationDeck) => {
    setPresentationDecks((prev) => [deck, ...prev]);
    setAgenda((prev) =>
      prev.some((e) => e.kind === 'presentation' && e.itemId === deck.id)
        ? prev
        : [...prev, { id: `ag-pres-${deck.id}`, itemId: deck.id, kind: 'presentation' }]
    );
    setActiveDeckId(deck.id);
    setLiveDeckId(deck.id);
    setLiveMediaSlideIndex(0);
    setLiveMode('presentation');
    setShowLogo(false);
    setClearText(false);
  };

  const handleSelectDeckInAgenda = (deckId: string) => {
    setActiveDeckId(deckId);
    setLiveDeckId(deckId);
    setLiveMediaSlideIndex(0);
    setLiveMode('presentation');
    setShowLogo(false);
    setClearText(false);
    setBlackout(false);
  };

  const handleRemovePresentationDeck = (deckId: string) => {
    const found = presentationDecks.find((d) => d.id === deckId);
    if (found) revokeDeckUrls(found);
    setPresentationDecks((prev) => prev.filter((d) => d.id !== deckId));
    setAgenda((prev) =>
      prev.filter((e) => !(e.kind === 'presentation' && e.itemId === deckId))
    );
    if (activeDeckId === deckId) setActiveDeckId(null);
    if (liveDeckId === deckId) {
      setLiveDeckId(null);
      setLiveMode('item');
    }
  };

  const handleProjectDeckSlide = (deck: PresentationDeck, slideIndex: number) => {
    setLiveDeckId(deck.id);
    setLiveMediaSlideIndex(slideIndex);
    setLiveMode('presentation');
    setShowLogo(false);
    setClearText(false);
  };

  const handleReorderAgenda = (fromEntryId: string, toEntryId: string) => {
    setAgenda((prev) => {
      const fromIdx = prev.findIndex((e) => e.id === fromEntryId);
      const toIdx = prev.findIndex((e) => e.id === toEntryId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const handleDropAgendaFiles = async (files: File[]) => {
    const imageFiles: File[] = [];
    for (const file of files) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.ppt') || lower.endsWith('.pptx')) {
        showToast(
          'Para fidelidad total en PowerPoint, expórtalo a PDF (Archivo → Guardar como → PDF) y arrástralo aquí.'
        );
        continue;
      }
      if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
        showToast(`Procesando PDF "${file.name}"...`);
        try {
          const deck = await loadPdfPresentation(file);
          handleAddPresentationDeck(deck);
          showToast(`PDF "${deck.name}" agregado a la agenda (${deck.slides.length} págs.)`);
        } catch {
          showToast(`No se pudo leer el PDF "${file.name}"`);
        }
        continue;
      }
      if (file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(lower)) {
        handleAddVideoFile(file);
        continue;
      }
      if (file.type.startsWith('image/')) {
        imageFiles.push(file);
        continue;
      }
      if (lower.endsWith('.txt') || file.type === 'text/plain') {
        const content = (await file.text()).trim();
        if (content) {
          handleCreateFromPaste(
            file.name.replace(/\.[^.]+$/, ''),
            'song',
            content,
            '2-lines',
            38
          );
        }
      }
    }

    if (imageFiles.length > 0) {
      try {
        const deck = await loadImageSequencePresentation(imageFiles);
        if (deck.slides.length > 0) {
          handleAddPresentationDeck(deck);
          showToast(
            `${deck.slides.length} ${
              deck.slides.length === 1 ? 'imagen agregada' : 'imágenes agregadas'
            } a la agenda`
          );
        }
      } catch {
        showToast('No se pudieron cargar las imágenes');
      }
    }
  };

  // JSON Backup Export / Restore & .txt Import
  const handleExportBackup = () => {
    const payload = {
      app: 'LumenCulto',
      exportedAt: new Date().toISOString(),
      items,
      agenda,
      globalStyle,
      logoText,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lumenculto-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo .json descargado');
  };

  const handleImportBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (Array.isArray(data.items) && data.items.length > 0) {
          setItems(data.items);
          setSelectedItemId(data.items[0].id);
          setLiveItemId(data.items[0].id);
          if (Array.isArray(data.agenda)) setAgenda(data.agenda);
          if (data.globalStyle) setGlobalStyle(data.globalStyle);
          if (typeof data.logoText === 'string') setLogoText(data.logoText);
          showToast('Respaldo restaurado en IndexedDB');
        } else {
          showToast('El archivo no contiene datos válidos');
        }
      } catch {
        showToast('No se pudo leer el archivo de respaldo');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleImportTxt = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '').trim();
      if (!content) return;
      const baseTitle = file.name.replace(/\.[^.]+$/, '');
      handleCreateFromPaste(baseTitle, 'song', content, '2-lines', 38);
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleDesktopNav = (view: WorkspaceView) => {
    setWorkspaceView(view);
    if (view === 'bibles') setMobilePane('bibles');
    else if (view === 'typography') setMobilePane('typography');
    else if (view === 'presentations') setMobilePane('presentations');
    else setMobilePane('editor');
  };

  const handleMobileNav = (pane: MobilePane) => {
    setMobilePane(pane);
    if (pane === 'bibles') setWorkspaceView('bibles');
    else if (pane === 'typography') setWorkspaceView('typography');
    else if (pane === 'presentations') setWorkspaceView('presentations');
    else setWorkspaceView('studio');
  };

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#0B0E13] text-[#F1F3F6] overflow-hidden">
      <input
        ref={importBackupRef}
        type="file"
        accept="application/json"
        onChange={handleImportBackup}
        className="hidden"
      />
      <input
        ref={importTxtRef}
        type="file"
        accept=".txt,text/plain"
        onChange={handleImportTxt}
        className="hidden"
      />

      {/* Clean 3-Zone Top Bar */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-4 md:gap-8 px-4 md:px-6 border-b border-[#1F2633] bg-[#0D1016]">
        <div className="text-[17px] font-bold font-display tracking-tight text-[#F6F8FA] whitespace-nowrap shrink-0">
          LumenCulto
        </div>

        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#9BA6B8]">
          <button
            type="button"
            onClick={() => handleDesktopNav('studio')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
              workspaceView === 'studio'
                ? 'text-[#F6F8FA] border-[#D9A441]'
                : 'border-transparent hover:text-[#F6F8FA]'
            }`}
          >
            Estudio
          </button>
          <button
            type="button"
            onClick={() => handleDesktopNav('bibles')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
              workspaceView === 'bibles'
                ? 'text-[#F6F8FA] border-[#D9A441]'
                : 'border-transparent hover:text-[#F6F8FA]'
            }`}
          >
            Biblias
          </button>
          <button
            type="button"
            onClick={() => handleDesktopNav('typography')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
              workspaceView === 'typography'
                ? 'text-[#F6F8FA] border-[#D9A441]'
                : 'border-transparent hover:text-[#F6F8FA]'
            }`}
          >
            Tipografía
          </button>
          <button
            type="button"
            onClick={() => handleDesktopNav('presentations')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
              workspaceView === 'presentations'
                ? 'text-[#F6F8FA] border-[#D9A441]'
                : 'border-transparent hover:text-[#F6F8FA]'
            }`}
          >
            Presentaciones
          </button>
          <button
            type="button"
            onClick={() => setBackupModalOpen(true)}
            className="hover:text-[#F6F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Respaldo
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setBeamModalOpen(true)}
          className={`flex items-center gap-2 px-3.5 md:px-4 min-h-[40px] py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            projectorConnected || (remoteSyncEnabled && user)
              ? 'bg-[#1D3526] border border-[#2F6A44] text-[#A9F0BE] hover:bg-[#23412E]'
              : 'bg-[#D9A441] text-[#111317] hover:bg-[#E5B454]'
          }`}
        >
          <Monitor className="w-4 h-4" />
          <span className="hidden sm:inline">
            {remoteSyncEnabled && user
              ? 'Remoto activo'
              : projectorConnected
              ? 'Video Beam conectado'
              : 'Video Beam'}
          </span>
          <span className="sm:hidden">Beam</span>
        </button>
      </header>

      {/* Main Responsive Workspace:
          - Desktop (lg+): 3-column resizable flex studio with draggable hairline splitters
          - Mobile / Tablet (<lg): focused single full-width pane via bottom touch dock */}
      <div
        className="flex-1 min-h-0 flex flex-row overflow-hidden"
        style={
          {
            '--left-w': `${layout.leftWidth}px`,
            '--right-w': `${layout.rightWidth}px`,
          } as React.CSSProperties
        }
      >
        <div
          className={`min-h-0 h-full overflow-hidden shrink-0 w-full lg:w-[var(--left-w)] ${
            mobilePane === 'library' ? 'block' : 'hidden lg:block'
          }`}
        >
          <LibraryPanel
            items={items}
            agenda={agenda}
            videos={videos}
            presentations={presentationDecks}
            bibles={allBibles}
            selectedBibleId={selectedBibleId}
            selectedItemId={selectedItemId}
            liveItemId={liveMode === 'item' ? liveItemId : null}
            liveVideoId={liveMode === 'video' ? liveVideoId : null}
            liveDeckId={liveMode === 'presentation' ? liveDeckId : null}
            agendaHeightPct={layout.agendaHeightPct}
            onResizeAgendaPct={handleResizeAgendaPct}
            onResetAgendaPct={() =>
              setLayout((p) => ({ ...p, agendaHeightPct: DEFAULT_LAYOUT.agendaHeightPct }))
            }
            onSelectItem={handleSelectItem}
            onSelectVideoInAgenda={handleSelectVideoInAgenda}
            onSelectDeckInAgenda={handleSelectDeckInAgenda}
            onAddVideoFile={handleAddVideoFile}
            onDropAgendaFiles={handleDropAgendaFiles}
            onRemoveVideo={handleRemoveVideo}
            onRemovePresentation={handleRemovePresentationDeck}
            onSelectBibleId={setSelectedBibleId}
            onOpenBibleCatalog={() => handleDesktopNav('bibles')}
            onLoadBiblePassage={handleLoadBiblePassage}
            onAddToAgenda={handleAddToAgenda}
            onRemoveFromAgenda={handleRemoveFromAgenda}
            onMoveAgendaEntry={handleMoveAgendaEntry}
            onReorderAgenda={handleReorderAgenda}
            onClearAgenda={() => setAgenda([])}
            onCreateItem={handleCreateItem}
            onOpenPasteModal={(kind) => {
              setPasteDefaultKind(kind);
              setPasteModalOpen(true);
            }}
          />
        </div>

        <ResizeHandle
          orientation="vertical"
          onDelta={handleResizeLeft}
          onReset={() => setLayout((p) => ({ ...p, leftWidth: DEFAULT_LAYOUT.leftWidth }))}
          title="Arrastra para ajustar el ancho de la biblioteca (doble clic restablece)"
        />

        <div
          className={`min-h-0 h-full overflow-hidden flex-1 min-w-0 w-full ${
            mobilePane === 'editor' ||
            mobilePane === 'bibles' ||
            mobilePane === 'typography' ||
            mobilePane === 'presentations'
              ? 'block'
              : 'hidden lg:block'
          }`}
        >
          {workspaceView === 'studio' && (
            <EditorPanel
              item={selectedItem}
              slides={selectedSlides}
              globalStyle={globalStyle}
              onUpdateItem={handleUpdateItem}
              onDuplicateItem={handleDuplicateItem}
              onDeleteItem={handleDeleteItem}
              onUpdateGlobalStyle={(patch) =>
                setGlobalStyle((prev) => ({ ...prev, ...patch }))
              }
              onSplitSlideAtLine={handleSplitSlideAtLine}
              onMergeSlideWithNext={handleMergeSlideWithNext}
              onOpenPasteModal={() => {
                setPasteDefaultKind(selectedItem?.kind ?? 'song');
                setPasteModalOpen(true);
              }}
              onCreateNew={handleCreateItem}
            />
          )}

          {workspaceView === 'bibles' && (
            <BiblePanel
              bibles={allBibles}
              selectedBibleId={selectedBibleId}
              onSelectBibleId={setSelectedBibleId}
              onImportBible={handleImportBible}
              onDeleteBible={handleDeleteBible}
              onProjectVerse={handleProjectBibleVerse}
              onSaveVerseToLibrary={handleSaveVerseToLibrary}
              onLoadPassage={handleLoadBiblePassage}
              onNotify={showToast}
            />
          )}

          {workspaceView === 'typography' && (
            <TypographyPanel
              style={globalStyle}
              logoText={logoText}
              onUpdateStyle={(patch) =>
                setGlobalStyle((prev) => ({ ...prev, ...patch }))
              }
              onApplyToAllItems={handleApplyStyleToAllItems}
              onNotify={showToast}
            />
          )}

          {workspaceView === 'presentations' && (
            <PresentationPanel
              decks={presentationDecks}
              activeDeckId={activeDeck?.id ?? null}
              liveDeckId={liveMode === 'presentation' ? liveDeckId : null}
              liveSlideIndex={liveMediaSlideIndex}
              onAddDeck={handleAddPresentationDeck}
              onSelectDeck={setActiveDeckId}
              onRemoveDeck={handleRemovePresentationDeck}
              onProjectDeckSlide={handleProjectDeckSlide}
              onAddVideoFile={handleAddVideoFile}
              onNotify={showToast}
            />
          )}
        </div>

        <ResizeHandle
          orientation="vertical"
          onDelta={handleResizeRight}
          onReset={() => setLayout((p) => ({ ...p, rightWidth: DEFAULT_LAYOUT.rightWidth }))}
          title="Arrastra para ajustar el ancho de diapositivas (doble clic restablece)"
        />

        <div
          className={`min-h-0 h-full overflow-hidden shrink-0 w-full lg:w-[var(--right-w)] ${
            mobilePane === 'slides' ? 'block' : 'hidden lg:block'
          }`}
        >
          <SlideListPanel
            slides={panelSlides}
            mediaSlides={liveMode === 'presentation' && liveDeck ? liveDeck.slides : undefined}
            mediaDeckName={liveMode === 'presentation' && liveDeck ? liveDeck.name : undefined}
            activeSlideIndex={
              liveMode === 'presentation' ? liveMediaSlideIndex : currentLivePayload.slideIndex
            }
            isCurrentItemLive={
              (workspaceView === 'bibles' && liveMode === 'quick-verse') ||
              (liveMode === 'item' && liveItemId === selectedItemId)
            }
            livePayload={currentLivePayload}
            frozen={frozen}
            previewHeightPx={layout.previewHeightPx}
            onResizePreviewHeight={handleResizePreviewHeight}
            onResetPreviewHeight={() =>
              setLayout((p) => ({ ...p, previewHeightPx: DEFAULT_LAYOUT.previewHeightPx }))
            }
            onSelectSlide={handleSelectSlide}
            onSelectMediaSlide={(idx) => {
              setLiveMediaSlideIndex(idx);
              setShowLogo(false);
              setClearText(false);
            }}
            onPrevSlide={handlePrevSlide}
            onNextSlide={handleNextSlide}
            onToggleBlackout={() => setBlackout((v) => !v)}
            onToggleClearText={() => setClearText((v) => !v)}
            onToggleFreeze={handleToggleFreeze}
            onToggleLogo={() => setShowLogo((v) => !v)}
            onSplitSlideAtLine={handleSplitSlideAtLine}
            onMergeSlideWithNext={handleMergeSlideWithNext}
            onOpenInAppFullscreen={() => setInAppFullscreen(true)}
            onToggleVideoPlay={() => setVideoPlaying((v) => !v)}
            onToggleVideoMute={() => setVideoMuted((v) => !v)}
            onToggleVideoLoop={() => setVideoLoop((v) => !v)}
            onRestartVideo={() => {
              setVideoSeekTime(0);
              setVideoSeekNonce((n) => n + 1);
              setVideoPlaying(true);
            }}
          />
        </div>
      </div>

      {/* Mobile-First Touch Remote Control Dock (<lg) */}
      <div className="lg:hidden shrink-0 border-t border-[#1F2633] bg-[#0D1016] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1.5">
        {/* Big thumb-friendly live slide buttons */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={handlePrevSlide}
            className="flex items-center justify-center gap-1 min-h-[44px] rounded-lg bg-[#161D2A] border border-[#242E42] text-[#F1F3F6] active:bg-[#232D40] text-xs font-medium cursor-pointer"
            aria-label="Diapositiva anterior"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>
          <button
            type="button"
            onClick={handleNextSlide}
            className="flex items-center justify-center gap-1 min-h-[44px] rounded-lg bg-[#D9A441] text-[#111317] active:bg-[#C69232] text-xs font-semibold cursor-pointer"
            aria-label="Siguiente diapositiva"
          >
            Siguiente
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setClearText((v) => !v)}
            className={`flex items-center justify-center gap-1 min-h-[44px] rounded-lg border text-xs font-medium cursor-pointer ${
              clearText
                ? 'bg-[#D9A441] border-[#D9A441] text-[#111317]'
                : 'bg-[#161D2A] border-[#242E42] text-[#CBD3DF]'
            }`}
          >
            <Type className="w-4 h-4" />
            Fondo
          </button>
          <button
            type="button"
            onClick={() => setBlackout((v) => !v)}
            className={`flex items-center justify-center gap-1 min-h-[44px] rounded-lg border text-xs font-medium cursor-pointer ${
              blackout
                ? 'bg-[#C94A4A] border-[#C94A4A] text-white'
                : 'bg-[#161D2A] border-[#242E42] text-[#CBD3DF]'
            }`}
          >
            <EyeOff className="w-4 h-4" />
            Negro
          </button>
        </div>

        {/* Pane switcher tabs */}
        <div className="grid grid-cols-6 gap-1">
          {(
            [
              ['library', 'Lista'],
              ['editor', 'Editar'],
              ['slides', 'Slides'],
              ['bibles', 'Biblia'],
              ['typography', 'Letra'],
              ['presentations', 'Media'],
            ] as [MobilePane, string][]
          ).map(([pane, label]) => (
            <button
              key={pane}
              type="button"
              onClick={() => handleMobileNav(pane)}
              className={`min-h-[38px] text-[10px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mobilePane === pane
                  ? 'bg-[#1E2635] text-[#F5C463]'
                  : 'text-[#8B96A8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Paste Single-Line Text Modal */}
      <PasteModal
        isOpen={pasteModalOpen}
        defaultKind={pasteDefaultKind}
        hasActiveItem={Boolean(selectedItem)}
        onClose={() => setPasteModalOpen(false)}
        onApplyToCurrent={handleApplyPasteToCurrent}
        onCreateNew={handleCreateFromPaste}
      />

      {/* Video Beam & Cloud Remote Modal */}
      <VideoBeamModal
        isOpen={beamModalOpen}
        isConnected={projectorConnected}
        remoteSyncEnabled={remoteSyncEnabled}
        user={user}
        cloudSongsCount={cloudSongsCount}
        logoText={logoText}
        onChangeLogoText={setLogoText}
        onToggleRemoteSync={() => setRemoteSyncEnabled((v) => !v)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onUploadLocalSongsToCloud={handleUploadLocalSongsToCloud}
        onClose={() => setBeamModalOpen(false)}
        onEnterInAppFullscreen={() => setInAppFullscreen(true)}
      />

      {/* Backup, Import & Keyboard Shortcuts Modal */}
      {backupModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setBackupModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-[#12161E] border border-[#252E3F] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2633]">
              <h3 className="text-sm font-semibold text-[#F4F6F9]">
                Respaldo local y atajos
              </h3>
              <button
                type="button"
                onClick={() => setBackupModalOpen(false)}
                className="p-1.5 rounded text-[#8D98AA] hover:text-[#F1F3F6] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5">
              <div className="space-y-2.5">
                <p className="text-xs text-[#8D98AA] leading-relaxed">
                  Las Biblias importadas y copia rápida local se guardan en <strong className="text-[#CBD3DF] font-medium">IndexedDB</strong>. Las canciones también se respaldan en <strong className="text-[#CBD3DF] font-medium">Firestore</strong> cuando inicias sesión con Google.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exportar respaldo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      importBackupRef.current?.click();
                      setBackupModalOpen(false);
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2A3447] text-[#E6EBF2] hover:bg-[#232D3F] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Restaurar JSON
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    importTxtRef.current?.click();
                    setBackupModalOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-md bg-[#161C27] border border-[#232C3D] text-[#CBD3DF] hover:bg-[#1E2634] cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Importar canción desde archivo .txt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLayout(DEFAULT_LAYOUT);
                    setBackupModalOpen(false);
                    showToast('Tamaño de paneles restablecido');
                  }}
                  className="w-full flex items-center justify-center px-3 py-2 text-xs font-medium rounded-md text-[#9BA6B8] hover:text-[#F1F3F6] hover:bg-[#1A212E] cursor-pointer"
                >
                  Restablecer tamaño de paneles
                </button>
              </div>

              <div className="pt-4 border-t border-[#1F2633]">
                <h4 className="text-xs font-semibold text-[#CBD3DF] mb-2">
                  Atajos de teclado en vivo
                </h4>
                <div className="divide-y divide-[#1F2633] text-xs">
                  {[
                    ['→ / ↓ / Espacio', 'Siguiente diapositiva'],
                    ['← / ↑', 'Diapositiva anterior'],
                    ['Ctrl + Enter', 'Dividir diapositiva en el editor'],
                    ['B', 'Activar / quitar pantalla negra'],
                    ['C', 'Ocultar / mostrar solo el texto'],
                    ['F', 'Congelar o reanudar proyección'],
                    ['Esc', 'Cerrar ventanas o pantalla completa'],
                  ].map(([key, desc]) => (
                    <div key={key} className="flex items-center justify-between py-2 gap-4">
                      <span className="font-mono text-[#D9A441]">{key}</span>
                      <span className="text-[#CBD3DF] text-right">{desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* In-app Fullscreen Projection Stage */}
      {inAppFullscreen && (
        <div className="fixed inset-0 z-[70] bg-black flex flex-col">
          <div className="relative flex-1">
            <SlideCanvas payload={emittedPayload} />

            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-2 rounded-lg bg-black/70 border border-white/15 backdrop-blur-sm">
              <button
                type="button"
                onClick={handlePrevSlide}
                className="p-2 rounded hover:bg-white/15 text-white cursor-pointer"
                aria-label="Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-white/85 px-2">
                {emittedPayload.totalSlides > 0
                  ? `${emittedPayload.slideIndex + 1} / ${emittedPayload.totalSlides}`
                  : '0 / 0'}
              </span>
              <button
                type="button"
                onClick={handleNextSlide}
                className="p-2 rounded hover:bg-white/15 text-white cursor-pointer"
                aria-label="Siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-white/20 mx-1" />
              <button
                type="button"
                onClick={() => setInAppFullscreen(false)}
                className="px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 rounded cursor-pointer"
              >
                Salir (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-28 lg:bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-lg bg-[#1A2230] border border-[#313D54] text-xs font-medium text-[#F5F7FA] whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  if (typeof window !== 'undefined') {
    const path = window.location.pathname.replace(/\/+$/, '');
    const isProjectorRoute =
      path === '/proyector' ||
      new URLSearchParams(window.location.search).get('projector') === 'true';

    if (isProjectorRoute) {
      return (
        <ErrorBoundary>
          <ProjectorWindow />
        </ErrorBoundary>
      );
    }
  }

  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}
