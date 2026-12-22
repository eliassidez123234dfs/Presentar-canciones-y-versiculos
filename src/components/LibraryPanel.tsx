import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  FileText,
  Film,
  GripVertical,
  Images,
  ListMusic,
  Music2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AgendaEntry,
  BibleBook,
  BibleChapter,
  BibleVersion,
  ItemKind,
  PresentationDeck,
  VideoMediaItem,
  WorshipItem,
} from '../types/worship';
import { findBibleSuggestions, BookSuggestion } from '../utils/bibleSearch';
import { ResizeHandle } from './ResizeHandle';

const ITEM_DRAG_MIME = 'text/lumenculto-item';
const AGENDA_DRAG_MIME = 'text/lumenculto-agenda-entry';

interface LibraryPanelProps {
  items: WorshipItem[];
  agenda: AgendaEntry[];
  videos: VideoMediaItem[];
  presentations: PresentationDeck[];
  bibles: BibleVersion[];
  selectedBibleId: string;
  selectedItemId: string | null;
  liveItemId: string | null;
  liveVideoId: string | null;
  liveDeckId: string | null;
  agendaHeightPct: number;
  onResizeAgendaPct: (deltaPx: number) => void;
  onResetAgendaPct: () => void;
  onSelectItem: (itemId: string) => void;
  onSelectVideoInAgenda: (videoId: string) => void;
  onSelectDeckInAgenda: (deckId: string) => void;
  onAddVideoFile: (file: File) => void;
  onDropAgendaFiles: (files: File[]) => void;
  onRemoveVideo: (videoId: string) => void;
  onRemovePresentation: (deckId: string) => void;
  onSelectBibleId: (bibleId: string) => void;
  onOpenBibleCatalog: () => void;
  onLoadBiblePassage: (
    bible: BibleVersion,
    book: BibleBook,
    chapter: BibleChapter,
    verseStart?: number,
    verseEnd?: number
  ) => void;
  onAddToAgenda: (itemId: string) => void;
  onRemoveFromAgenda: (entryId: string) => void;
  onMoveAgendaEntry: (entryId: string, direction: 'up' | 'down') => void;
  onReorderAgenda: (fromEntryId: string, toEntryId: string) => void;
  onClearAgenda: () => void;
  onCreateItem: (kind: ItemKind) => void;
  onOpenPasteModal: (kind: ItemKind) => void;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  items,
  agenda,
  videos,
  presentations,
  bibles,
  selectedBibleId,
  selectedItemId,
  liveItemId,
  liveVideoId,
  liveDeckId,
  agendaHeightPct,
  onResizeAgendaPct,
  onResetAgendaPct,
  onSelectItem,
  onSelectVideoInAgenda,
  onSelectDeckInAgenda,
  onAddVideoFile,
  onDropAgendaFiles,
  onRemoveVideo,
  onRemovePresentation,
  onSelectBibleId,
  onOpenBibleCatalog,
  onLoadBiblePassage,
  onAddToAgenda,
  onRemoveFromAgenda,
  onMoveAgendaEntry,
  onReorderAgenda,
  onClearAgenda,
  onCreateItem,
  onOpenPasteModal,
}) => {
  const [libraryTab, setLibraryTab] = useState<ItemKind>('song');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'number' | 'title'>('number');
  const [isDragOverAgenda, setIsDragOverAgenda] = useState(false);
  const [dragOverEntryId, setDragOverEntryId] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  const itemsMap = useMemo(() => {
    const map = new Map<string, WorshipItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const videosMap = useMemo(() => {
    const map = new Map<string, VideoMediaItem>();
    for (const video of videos) map.set(video.id, video);
    return map;
  }, [videos]);

  const decksMap = useMemo(() => {
    const map = new Map<string, PresentationDeck>();
    for (const deck of presentations) map.set(deck.id, deck);
    return map;
  }, [presentations]);

  const biblesMap = useMemo(() => {
    const map = new Map<string, BibleVersion>();
    for (const bible of bibles) map.set(bible.id, bible);
    return map;
  }, [bibles]);

  // Automatic 3-4 letter Bible reference autocomplete across all installed Bibles
  const bibleSuggestions = useMemo(() => {
    if (libraryTab !== 'verse') return [];
    const trimmed = search.trim();
    if (trimmed.length < 2) return [];
    return findBibleSuggestions(bibles, selectedBibleId, trimmed, 16);
  }, [libraryTab, bibles, selectedBibleId, search]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (item.kind !== libraryTab) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.number.toLowerCase().includes(q) ||
        item.reference.toLowerCase().includes(q) ||
        item.rawText.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'number') {
        const na = parseInt(a.number, 10);
        const nb = parseInt(b.number, 10);
        if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) {
          return na - nb;
        }
        return a.number.localeCompare(b.number, 'es');
      }
      return a.title.localeCompare(b.title, 'es');
    });
  }, [items, libraryTab, search, sortBy]);

  const handleSelectSuggestion = (suggestion: BookSuggestion) => {
    const bible = biblesMap.get(suggestion.bibleId);
    if (!bible) return;
    const chapter = suggestion.chapter ?? suggestion.book.chapters[0];
    if (!chapter) return;
    onSelectBibleId(bible.id);
    onLoadBiblePassage(
      bible,
      suggestion.book,
      chapter,
      suggestion.verseStart,
      suggestion.verseEnd
    );
  };

  const handleVideoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    onAddVideoFile(file);
    event.target.value = '';
  };

  const handleMediaFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    onDropAgendaFiles(Array.from(files));
    event.target.value = '';
  };

  const handleAgendaDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const hasFiles = e.dataTransfer.types.includes('Files');
    const hasLibraryItem = e.dataTransfer.types.includes(ITEM_DRAG_MIME);
    if (hasFiles || hasLibraryItem) {
      e.dataTransfer.dropEffect = 'copy';
      if (!isDragOverAgenda) setIsDragOverAgenda(true);
    }
  };

  const handleAgendaDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOverAgenda(false);
    }
  };

  const handleAgendaDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverAgenda(false);
    setDragOverEntryId(null);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropAgendaFiles(Array.from(e.dataTransfer.files));
      return;
    }

    const draggedItemId = e.dataTransfer.getData(ITEM_DRAG_MIME);
    if (draggedItemId) {
      onAddToAgenda(draggedItemId);
    }
  };

  const handleEntryDragStart = (e: React.DragEvent<HTMLLIElement>, entryId: string) => {
    e.dataTransfer.setData(AGENDA_DRAG_MIME, entryId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleEntryDragOver = (e: React.DragEvent<HTMLLIElement>, entryId: string) => {
    if (e.dataTransfer.types.includes(AGENDA_DRAG_MIME)) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverEntryId !== entryId) setDragOverEntryId(entryId);
    }
  };

  const handleEntryDrop = (e: React.DragEvent<HTMLLIElement>, targetEntryId: string) => {
    const fromEntryId = e.dataTransfer.getData(AGENDA_DRAG_MIME);
    if (!fromEntryId) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOverEntryId(null);
    setIsDragOverAgenda(false);
    if (fromEntryId !== targetEntryId) {
      onReorderAgenda(fromEntryId, targetEntryId);
    }
  };

  return (
    <aside className="flex flex-col h-full min-h-0 bg-[#10141B]">
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={handleVideoFileChange}
        className="hidden"
      />
      <input
        ref={mediaInputRef}
        type="file"
        accept=".pdf,application/pdf,.ppt,.pptx,image/*,video/*,.txt"
        multiple
        onChange={handleMediaFileChange}
        className="hidden"
      />

      {/* Agenda del Culto (resizable vertical height + drag & drop files / reorder) */}
      <div
        className={`relative flex flex-col min-h-[140px] shrink-0 overflow-hidden transition-colors ${
          isDragOverAgenda ? 'bg-[#1A2130]' : ''
        }`}
        style={{ height: `${agendaHeightPct}%` }}
        onDragOver={handleAgendaDragOver}
        onDragLeave={handleAgendaDragLeave}
        onDrop={handleAgendaDrop}
      >
        {/* Row 1: Title & Vaciar */}
        <div className="px-3 pt-2.5 pb-2 border-b border-[#1F2633]/70 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ListMusic className="w-4 h-4 text-[#D9A441] shrink-0" />
              <h2 className="text-[13px] font-semibold text-[#F1F3F6] truncate">
                Agenda del culto
              </h2>
              <span className="text-xs text-[#7E899B] tabular-nums shrink-0">
                {agenda.length}
              </span>
            </div>
            {agenda.length > 0 && (
              <button
                type="button"
                onClick={onClearAgenda}
                className="text-xs text-[#8D98AA] hover:text-[#E56B6F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Vaciar agenda"
              >
                Vaciar
              </button>
            )}
          </div>

          {/* Row 2: Separated media action strip */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => mediaInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded bg-[#18202D] border border-[#283347] text-[#E6EBF2] hover:bg-[#222C3E] transition-colors whitespace-nowrap cursor-pointer"
              title="Agregar PDF, PowerPoint, imágenes o texto a la agenda"
            >
              <Upload className="w-3 h-3 text-[#D9A441]" />
              PDF / Img
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded bg-[#18202D] border border-[#283347] text-[#E6EBF2] hover:bg-[#222C3E] transition-colors whitespace-nowrap cursor-pointer"
              title="Agregar un video temporal a la agenda"
            >
              <Film className="w-3 h-3 text-[#D9A441]" />
              Video
            </button>
          </div>
        </div>

        {/* Drag overlay indicator */}
        {isDragOverAgenda && (
          <div className="absolute inset-2 z-20 rounded-lg border-2 border-dashed border-[#D9A441] bg-[#0D1119]/90 flex flex-col items-center justify-center text-center p-4 pointer-events-none">
            <Upload className="w-5 h-5 text-[#D9A441] mb-1.5" />
            <p className="text-xs font-semibold text-[#F5C463]">
              Suelta aquí para agregar a la agenda
            </p>
            <p className="text-[11px] text-[#AEB8C9] mt-0.5">
              PDF, imágenes, video, canciones o PowerPoint (.pdf)
            </p>
          </div>
        )}

        <div className="flex-1 overflow-y-auto studio-scroll px-2 py-2">
          {agenda.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-4">
              <p className="text-xs text-[#8D98AA] leading-relaxed">
                Arrastra aquí archivos PDF, imágenes, videos o canciones desde tu biblioteca.
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {agenda.map((entry, idx) => {
                const isDropTarget = dragOverEntryId === entry.id;
                const dropBorderClass = isDropTarget ? 'border-t-2 border-[#D9A441]' : '';

                // Video entry
                if (entry.kind === 'video') {
                  const video = videosMap.get(entry.itemId);
                  if (!video) return null;
                  const isLive = liveVideoId === video.id;
                  return (
                    <li
                      key={entry.id}
                      draggable
                      onDragStart={(e) => handleEntryDragStart(e, entry.id)}
                      onDragOver={(e) => handleEntryDragOver(e, entry.id)}
                      onDragLeave={() => setDragOverEntryId((p) => (p === entry.id ? null : p))}
                      onDrop={(e) => handleEntryDrop(e, entry.id)}
                      onClick={() => onSelectVideoInAgenda(video.id)}
                      className={`group flex items-center gap-1.5 px-2 py-2 rounded-md transition-colors cursor-pointer ${dropBorderClass} ${
                        isLive
                          ? 'bg-[#1D2432] text-[#F5F7FA] ring-1 ring-inset ring-[#D9A441]/55'
                          : 'text-[#C8D0DC] hover:bg-[#161B25]'
                      }`}
                    >
                      <GripVertical className="w-3 h-3 text-[#566175] opacity-60 group-hover:opacity-100 shrink-0 cursor-grab" />
                      <span className="text-[11px] font-mono tabular-nums text-[#6F7A8C] w-4 shrink-0">
                        {idx + 1}
                      </span>
                      <Film className="w-3.5 h-3.5 text-[#D9A441] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-medium truncate">
                          {video.name}
                        </div>
                        <div className="text-[11px] text-[#7E899B] flex items-center gap-1.5 truncate">
                          <span>Video</span>
                          {isLive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#D9A441] font-medium">En vivo</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveAgendaEntry(entry.id, 'up');
                          }}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-[#252E3F] text-[#94A0B4] disabled:opacity-30 cursor-pointer"
                          aria-label="Subir en la agenda"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveAgendaEntry(entry.id, 'down');
                          }}
                          disabled={idx === agenda.length - 1}
                          className="p-1 rounded hover:bg-[#252E3F] text-[#94A0B4] disabled:opacity-30 cursor-pointer"
                          aria-label="Bajar en la agenda"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveVideo(video.id);
                          }}
                          className="p-1 rounded hover:bg-[#312025] text-[#94A0B4] hover:text-[#F07178] cursor-pointer"
                          aria-label="Quitar video de la agenda"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                }

                // Presentation entry (PDF or Image sequence)
                if (entry.kind === 'presentation') {
                  const deck = decksMap.get(entry.itemId);
                  if (!deck) return null;
                  const isLive = liveDeckId === deck.id;
                  return (
                    <li
                      key={entry.id}
                      draggable
                      onDragStart={(e) => handleEntryDragStart(e, entry.id)}
                      onDragOver={(e) => handleEntryDragOver(e, entry.id)}
                      onDragLeave={() => setDragOverEntryId((p) => (p === entry.id ? null : p))}
                      onDrop={(e) => handleEntryDrop(e, entry.id)}
                      onClick={() => onSelectDeckInAgenda(deck.id)}
                      className={`group flex items-center gap-1.5 px-2 py-2 rounded-md transition-colors cursor-pointer ${dropBorderClass} ${
                        isLive
                          ? 'bg-[#1D2432] text-[#F5F7FA] ring-1 ring-inset ring-[#D9A441]/55'
                          : 'text-[#C8D0DC] hover:bg-[#161B25]'
                      }`}
                    >
                      <GripVertical className="w-3 h-3 text-[#566175] opacity-60 group-hover:opacity-100 shrink-0 cursor-grab" />
                      <span className="text-[11px] font-mono tabular-nums text-[#6F7A8C] w-4 shrink-0">
                        {idx + 1}
                      </span>
                      {deck.sourceType === 'pdf' ? (
                        <FileText className="w-3.5 h-3.5 text-[#93C5FD] shrink-0" />
                      ) : (
                        <Images className="w-3.5 h-3.5 text-[#93C5FD] shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-medium truncate">
                          {deck.name}
                        </div>
                        <div className="text-[11px] text-[#7E899B] flex items-center gap-1.5 truncate">
                          <span>
                            {deck.sourceType === 'pdf' ? 'PDF' : 'Imágenes'} · {deck.slides.length}
                          </span>
                          {isLive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#D9A441] font-medium">En vivo</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveAgendaEntry(entry.id, 'up');
                          }}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-[#252E3F] text-[#94A0B4] disabled:opacity-30 cursor-pointer"
                          aria-label="Subir en la agenda"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveAgendaEntry(entry.id, 'down');
                          }}
                          disabled={idx === agenda.length - 1}
                          className="p-1 rounded hover:bg-[#252E3F] text-[#94A0B4] disabled:opacity-30 cursor-pointer"
                          aria-label="Bajar en la agenda"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemovePresentation(deck.id);
                          }}
                          className="p-1 rounded hover:bg-[#312025] text-[#94A0B4] hover:text-[#F07178] cursor-pointer"
                          aria-label="Quitar presentación de la agenda"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                }

                // Song / Verse entry
                const item = itemsMap.get(entry.itemId);
                if (!item) return null;
                const isSelected = selectedItemId === item.id;
                const isLive = liveItemId === item.id;
                return (
                  <li
                    key={entry.id}
                    draggable
                    onDragStart={(e) => handleEntryDragStart(e, entry.id)}
                    onDragOver={(e) => handleEntryDragOver(e, entry.id)}
                    onDragLeave={() => setDragOverEntryId((p) => (p === entry.id ? null : p))}
                    onDrop={(e) => handleEntryDrop(e, entry.id)}
                    className={`group flex items-center gap-1.5 px-2 py-2 rounded-md transition-colors cursor-pointer ${dropBorderClass} ${
                      isSelected
                        ? 'bg-[#1B2230] text-[#F5F7FA]'
                        : 'text-[#C8D0DC] hover:bg-[#161B25]'
                    }`}
                    onClick={() => onSelectItem(item.id)}
                  >
                    <GripVertical className="w-3 h-3 text-[#566175] opacity-60 group-hover:opacity-100 shrink-0 cursor-grab" />
                    <span className="text-[11px] font-mono tabular-nums text-[#6F7A8C] w-4 shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-medium truncate">
                          {item.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#7E899B] flex items-center gap-1.5 truncate">
                        <span>{item.kind === 'song' ? 'Canción' : 'Versículo'}</span>
                        {isLive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#D9A441] font-medium">En vivo</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveAgendaEntry(entry.id, 'up');
                        }}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-[#252E3F] text-[#94A0B4] disabled:opacity-30 cursor-pointer"
                        aria-label="Subir en la agenda"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveAgendaEntry(entry.id, 'down');
                        }}
                        disabled={idx === agenda.length - 1}
                        className="p-1 rounded hover:bg-[#252E3F] text-[#94A0B4] disabled:opacity-30 cursor-pointer"
                        aria-label="Bajar en la agenda"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveFromAgenda(entry.id);
                        }}
                        className="p-1 rounded hover:bg-[#312025] text-[#94A0B4] hover:text-[#F07178] cursor-pointer"
                        aria-label="Quitar de la agenda"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Resizable horizontal split between Agenda & Biblioteca */}
      <ResizeHandle
        orientation="horizontal"
        onDelta={onResizeAgendaPct}
        onReset={onResetAgendaPct}
        title="Arrastra para ajustar Agenda y Biblioteca (doble clic restablece)"
      />

      {/* Biblioteca: Canciones / Versículos + Biblias */}
      <div className="flex flex-col flex-1 min-h-[180px]">
        <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
          <div className="flex items-center gap-1 p-0.5 bg-[#0B0E13] rounded-md border border-[#1F2633]">
            <button
              type="button"
              onClick={() => setLibraryTab('song')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                libraryTab === 'song'
                  ? 'bg-[#1D2432] text-[#F5F7FA]'
                  : 'text-[#8B96A8] hover:text-[#DCE2EC]'
              }`}
            >
              <Music2 className="w-3.5 h-3.5" />
              Canciones
            </button>
            <button
              type="button"
              onClick={() => setLibraryTab('verse')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                libraryTab === 'verse'
                  ? 'bg-[#1D2432] text-[#F5F7FA]'
                  : 'text-[#8B96A8] hover:text-[#DCE2EC]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Versículos
            </button>
          </div>
          <button
            type="button"
            onClick={() => onCreateItem(libraryTab)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E4B354] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={libraryTab === 'song' ? 'Agregar nueva canción' : 'Agregar nuevo versículo'}
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo
          </button>
        </div>

        {/* Active Bible selector directly inside Versículos tab */}
        {libraryTab === 'verse' && (
          <div className="px-3 pb-2 flex items-center gap-1.5">
            <select
              value={selectedBibleId}
              onChange={(e) => onSelectBibleId(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] font-medium rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#E6EBF2] focus:outline-none focus:border-[#D9A441]"
              aria-label="Seleccionar versión de Biblia"
            >
              {bibles.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.abbrev} · {b.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onOpenBibleCatalog}
              className="px-2 py-1.5 text-[11px] font-medium rounded-md bg-[#18202D] border border-[#283347] text-[#E8B85B] hover:bg-[#222C3E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Descargar o importar más Biblias"
            >
              Biblias
            </button>
          </div>
        )}

        {/* Search & sort */}
        <div className="px-3 pb-2 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#6F7A8C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && libraryTab === 'verse' && bibleSuggestions.length > 0) {
                  e.preventDefault();
                  handleSelectSuggestion(bibleSuggestions[0]);
                }
              }}
              placeholder={
                libraryTab === 'song'
                  ? 'Buscar título, letra o #...'
                  : 'Ej: jua 3:16, sal 23, fil...'
              }
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#F1F3F6] placeholder-[#687385] focus:outline-none focus:border-[#D9A441]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6F7A8C] hover:text-[#D5DCE6] cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSortBy((s) => (s === 'number' ? 'title' : 'number'))}
            className="px-2 py-1.5 text-[11px] font-medium rounded-md bg-[#151A24] border border-[#232B3A] text-[#AEB8C9] hover:text-[#F1F3F6] hover:border-[#344056] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            title="Cambiar orden"
          >
            {sortBy === 'number' ? '#' : 'A–Z'}
          </button>
        </div>

        {/* Library list + smart Bible suggestions */}
        <div className="flex-1 overflow-y-auto studio-scroll px-2 pb-3 space-y-2">
          {libraryTab === 'verse' && bibleSuggestions.length > 0 && (
            <div className="pb-2 border-b border-[#1F2633]">
              <div className="px-2 pb-1 flex items-center justify-between text-[10px] font-medium text-[#8C97AA]">
                <span>Coincidencias en Biblias</span>
                <span>Enter abre la 1.ª</span>
              </div>
              <ul className="space-y-0.5">
                {bibleSuggestions.map((sug, idx) => (
                  <li key={`${sug.bibleId}-${sug.label}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => handleSelectSuggestion(sug)}
                      className="w-full text-left px-2.5 py-2 rounded-md bg-[#141A24] hover:bg-[#1E2738] border border-transparent hover:border-[#D9A441]/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[#F5F7FA] truncate">
                          {sug.label}
                        </span>
                        <span className="text-[10px] font-mono text-[#E8B85B] shrink-0">
                          {sug.bibleAbbrev}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8E9AAF] truncate mt-0.5">
                        {sug.previewText}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {filteredItems.length === 0 ? (
            libraryTab === 'verse' && bibleSuggestions.length > 0 ? null : (
              <div className="py-8 px-4 text-center space-y-3">
                <p className="text-xs text-[#8D98AA]">
                  {libraryTab === 'song'
                    ? 'No se encontraron canciones.'
                    : 'Escribe 3 letras (ej: sal, jua, fil) para buscar en las Biblias o agrega un versículo.'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenPasteModal(libraryTab)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#1D2432] text-[#F1F3F6] hover:bg-[#273042] transition-colors cursor-pointer"
                >
                  Pegar texto corrido
                </button>
              </div>
            )
          ) : (
            <ul className="space-y-0.5">
              {filteredItems.map((item) => {
                const isSelected = selectedItemId === item.id;
                return (
                  <li
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(ITEM_DRAG_MIME, item.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => onSelectItem(item.id)}
                    onDoubleClick={() => onAddToAgenda(item.id)}
                    className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-md cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#1D2432] text-[#F6F8FA] ring-1 ring-inset ring-[#D9A441]/50'
                        : 'text-[#CBD3DF] hover:bg-[#161B25]'
                    }`}
                    title="Arrastra hacia arriba para agregar a la agenda"
                  >
                    <span className="text-[11px] font-mono tabular-nums text-[#7C879A] w-7 shrink-0">
                      {item.number || '—'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium truncate leading-snug">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[#7E899B] truncate">
                        {item.adaptSettings.mode === '2-lines'
                          ? '2 renglones'
                          : item.adaptSettings.mode === '3-lines'
                          ? '3 renglones'
                          : item.adaptSettings.mode === '4-lines'
                          ? '4 renglones'
                          : item.adaptSettings.mode === 'by-verse'
                          ? 'Por versículo'
                          : item.adaptSettings.mode === 'by-space'
                          ? 'Por espacio'
                          : 'Manual'}
                        {item.musicalKey ? ` · ${item.musicalKey}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToAgenda(item.id);
                      }}
                      className="p-1.5 rounded-md opacity-60 group-hover:opacity-100 hover:bg-[#2A3346] text-[#D9A441] transition-all shrink-0 cursor-pointer"
                      title="Agregar a la agenda"
                      aria-label={`Agregar ${item.title} a la agenda`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
};
