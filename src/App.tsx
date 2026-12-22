/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileUp, Monitor, Upload, X } from 'lucide-react';
import {
  AgendaEntry,
  BibleVersion,
  ItemKind,
  LineAdaptMode,
  LiveProjectionPayload,
  PresentationDeck,
  ProjectionStyle,
  Slide,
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
import { LibraryPanel } from './components/LibraryPanel';
import { EditorPanel } from './components/EditorPanel';
import { BiblePanel } from './components/BiblePanel';
import { PresentationPanel } from './components/PresentationPanel';
import { SlideListPanel } from './components/SlideListPanel';
import { PasteModal } from './components/PasteModal';
import { ProjectorWindow } from './components/ProjectorWindow';
import { SlideCanvas } from './components/SlideCanvas';
import { VideoBeamModal } from './components/VideoBeamModal';

type WorkspaceView = 'studio' | 'bibles' | 'presentations';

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

function StudioApp() {
  const [hydrated, setHydrated] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('studio');

  const [items, setItems] = useState<WorshipItem[]>(SEED_LIBRARY);
  const [agenda, setAgenda] = useState<AgendaEntry[]>(DEFAULT_AGENDA);
  const [globalStyle, setGlobalStyle] = useState<ProjectionStyle>(DEFAULT_PROJECTION_STYLE);
  const [logoText, setLogoText] = useState<string>('LumenCulto');

  // Bibles persisted in IndexedDB (+ sample RVR1909 always available)
  const [importedBibles, setImportedBibles] = useState<BibleVersion[]>([]);
  const [selectedBibleId, setSelectedBibleId] = useState<string>(SAMPLE_BIBLE.id);

  // Temporary session-only presentations (PDF / sequential images — NOT saved to IndexedDB)
  const [presentationDecks, setPresentationDecks] = useState<PresentationDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [liveDeckId, setLiveDeckId] = useState<string | null>(null);
  const [liveMediaSlideIndex, setLiveMediaSlideIndex] = useState(0);
  const [liveMode, setLiveMode] = useState<'item' | 'presentation' | 'quick-verse'>('item');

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

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  // Hydrate persistent state from IndexedDB (with automatic legacy localStorage migration)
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

  // Slides displayed in the right-hand SlideListPanel
  const panelSlides =
    workspaceView === 'bibles' && liveMode === 'quick-verse' && quickVerseSlides.length > 0
      ? quickVerseSlides
      : selectedSlides;

  const currentLivePayload: LiveProjectionPayload = useMemo(() => {
    // Mode 1: PDF / Image Presentation Slide (session-only)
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

    // Mode 2: Quick-projected Bible verse from BiblePanel
    if (liveMode === 'quick-verse' && quickVerse && quickVerseSlides.length > 0) {
      const idx = Math.min(liveSlideIndex, quickVerseSlides.length - 1);
      const bibleStyle: ProjectionStyle = {
        ...globalStyle,
        fontFamily: 'serif',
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

    // Mode 3: Standard song or saved verse slide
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

  // Real-time dual-screen BroadcastChannel sync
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

  const handleSelectItem = (itemId: string) => {
    setSelectedItemId(itemId);
    setWorkspaceView('studio');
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

  // Global keyboard shortcuts for live booth operation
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
    setAgenda((prev) => [...prev, { id: `ag-${Date.now()}`, itemId: newId }]);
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
    showToast('Elemento duplicado');
  };

  const handleDeleteItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    setAgenda((prev) => prev.filter((ag) => ag.itemId !== itemId));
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

  // Bible handlers (stored persistently in IndexedDB)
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
    if (addToAgenda) {
      setAgenda((prev) => [...prev, { id: `ag-${Date.now()}`, itemId: newId }]);
    }
    showToast(`${reference} guardado en la biblioteca y agenda`);
  };

  // Presentation deck handlers (session-only memory)
  const handleAddPresentationDeck = (deck: PresentationDeck) => {
    setPresentationDecks((prev) => [deck, ...prev]);
    setActiveDeckId(deck.id);
    setLiveDeckId(deck.id);
    setLiveMediaSlideIndex(0);
    setLiveMode('presentation');
    setShowLogo(false);
    setClearText(false);
  };

  const handleRemovePresentationDeck = (deckId: string) => {
    setPresentationDecks((prev) => prev.filter((d) => d.id !== deckId));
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

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0E13] text-[#F1F3F6] overflow-hidden">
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
      <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-6 border-b border-[#1F2633] bg-[#0D1016]">
        {/* Zone 1: Single wordmark */}
        <div className="text-[17px] font-bold font-display tracking-tight text-[#F6F8FA] whitespace-nowrap shrink-0">
          LumenCulto
        </div>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#9BA6B8]">
          <button
            type="button"
            onClick={() => setWorkspaceView('studio')}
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
            onClick={() => setWorkspaceView('bibles')}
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
            onClick={() => setWorkspaceView('presentations')}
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
            onClick={() => {
              setPasteDefaultKind(selectedItem?.kind ?? 'song');
              setPasteModalOpen(true);
            }}
            className="hover:text-[#F6F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pegar texto
          </button>
          <button
            type="button"
            onClick={() => setBackupModalOpen(true)}
            className="hover:text-[#F6F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Respaldo
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={() => setBeamModalOpen(true)}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            projectorConnected
              ? 'bg-[#1D3526] border border-[#2F6A44] text-[#A9F0BE] hover:bg-[#23412E]'
              : 'bg-[#D9A441] text-[#111317] hover:bg-[#E5B454]'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
          {projectorConnected ? 'Video Beam conectado' : 'Conectar Video Beam'}
        </button>
      </header>

      {/* Mobile View Switcher (visible below md) */}
      <div className="flex md:hidden items-center gap-1 px-3 py-2 border-b border-[#1F2633] bg-[#0E1219] overflow-x-auto">
        {(
          [
            ['studio', 'Estudio'],
            ['bibles', 'Biblias'],
            ['presentations', 'PDF / Img'],
          ] as [WorkspaceView, string][]
        ).map(([view, label]) => (
          <button
            key={view}
            type="button"
            onClick={() => setWorkspaceView(view)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              workspaceView === view
                ? 'bg-[#D9A441] text-[#111317]'
                : 'bg-[#161C27] text-[#AEB8C9]'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setBackupModalOpen(true)}
          className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#161C27] text-[#AEB8C9] whitespace-nowrap shrink-0 ml-auto"
        >
          Respaldo
        </button>
      </div>

      {/* Main 3-Column Broadcast Studio Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)_316px] xl:grid-cols-[296px_minmax(0,1fr)_344px] overflow-y-auto lg:overflow-hidden">
        <LibraryPanel
          items={items}
          agenda={agenda}
          selectedItemId={selectedItemId}
          liveItemId={liveMode === 'item' ? liveItemId : null}
          onSelectItem={handleSelectItem}
          onAddToAgenda={handleAddToAgenda}
          onRemoveFromAgenda={handleRemoveFromAgenda}
          onMoveAgendaEntry={handleMoveAgendaEntry}
          onClearAgenda={() => setAgenda([])}
          onCreateItem={handleCreateItem}
          onOpenPasteModal={(kind) => {
            setPasteDefaultKind(kind);
            setPasteModalOpen(true);
          }}
        />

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
            onNotify={showToast}
          />
        )}

        <SlideListPanel
          slides={panelSlides}
          activeSlideIndex={
            liveMode === 'presentation' ? liveMediaSlideIndex : currentLivePayload.slideIndex
          }
          isCurrentItemLive={
            (workspaceView === 'bibles' && liveMode === 'quick-verse') ||
            (liveMode === 'item' && liveItemId === selectedItemId)
          }
          livePayload={currentLivePayload}
          frozen={frozen}
          onSelectSlide={handleSelectSlide}
          onPrevSlide={handlePrevSlide}
          onNextSlide={handleNextSlide}
          onToggleBlackout={() => setBlackout((v) => !v)}
          onToggleClearText={() => setClearText((v) => !v)}
          onToggleFreeze={handleToggleFreeze}
          onToggleLogo={() => setShowLogo((v) => !v)}
          onSplitSlideAtLine={handleSplitSlideAtLine}
          onMergeSlideWithNext={handleMergeSlideWithNext}
          onOpenInAppFullscreen={() => setInAppFullscreen(true)}
        />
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

      {/* Video Beam Connection Modal */}
      <VideoBeamModal
        isOpen={beamModalOpen}
        isConnected={projectorConnected}
        logoText={logoText}
        onChangeLogoText={setLogoText}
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
                className="p-1 rounded text-[#8D98AA] hover:text-[#F1F3F6] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5">
              <div className="space-y-2.5">
                <p className="text-xs text-[#8D98AA] leading-relaxed">
                  Tus canciones, agenda y Biblias importadas se guardan automáticamente en <strong className="text-[#CBD3DF] font-medium">IndexedDB</strong> en este navegador. Exporta una copia en JSON para llevarla a otro equipo.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] cursor-pointer"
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
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2A3447] text-[#E6EBF2] hover:bg-[#232D3F] cursor-pointer"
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
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#161C27] border border-[#232C3D] text-[#CBD3DF] hover:bg-[#1E2634] cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Importar canción desde archivo .txt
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
                className="p-1.5 rounded hover:bg-white/15 text-white cursor-pointer"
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
                className="p-1.5 rounded hover:bg-white/15 text-white cursor-pointer"
                aria-label="Siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-white/20 mx-1" />
              <button
                type="button"
                onClick={() => setInAppFullscreen(false)}
                className="px-2.5 py-1 text-xs font-medium text-white hover:bg-white/15 rounded cursor-pointer"
              >
                Salir (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-lg bg-[#1A2230] border border-[#313D54] text-xs font-medium text-[#F5F7FA]">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const isProjectorRoute =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('projector') === 'true';

  if (isProjectorRoute) {
    return <ProjectorWindow />;
  }

  return <StudioApp />;
}
