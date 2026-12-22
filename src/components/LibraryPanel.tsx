import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ListMusic,
  Music2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AgendaEntry, ItemKind, WorshipItem } from '../types/worship';

interface LibraryPanelProps {
  items: WorshipItem[];
  agenda: AgendaEntry[];
  selectedItemId: string | null;
  liveItemId: string | null;
  onSelectItem: (itemId: string) => void;
  onAddToAgenda: (itemId: string) => void;
  onRemoveFromAgenda: (entryId: string) => void;
  onMoveAgendaEntry: (entryId: string, direction: 'up' | 'down') => void;
  onClearAgenda: () => void;
  onCreateItem: (kind: ItemKind) => void;
  onOpenPasteModal: (kind: ItemKind) => void;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  items,
  agenda,
  selectedItemId,
  liveItemId,
  onSelectItem,
  onAddToAgenda,
  onRemoveFromAgenda,
  onMoveAgendaEntry,
  onClearAgenda,
  onCreateItem,
  onOpenPasteModal,
}) => {
  const [libraryTab, setLibraryTab] = useState<ItemKind>('song');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'number' | 'title'>('number');

  const itemsMap = useMemo(() => {
    const map = new Map<string, WorshipItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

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

  return (
    <aside className="flex flex-col h-full min-h-0 bg-[#10141B] border-r border-[#1F2633]">
      {/* Agenda del Culto */}
      <div className="flex flex-col min-h-[34%] max-h-[42%] border-b border-[#1F2633]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#1F2633]/70">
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

        <div className="flex-1 overflow-y-auto studio-scroll px-2 py-2">
          {agenda.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-4">
              <p className="text-xs text-[#8D98AA] leading-relaxed">
                Tu agenda está vacía. Agrega canciones o versículos desde la biblioteca.
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {agenda.map((entry, idx) => {
                const item = itemsMap.get(entry.itemId);
                if (!item) return null;
                const isSelected = selectedItemId === item.id;
                const isLive = liveItemId === item.id;
                return (
                  <li
                    key={entry.id}
                    className={`group flex items-center gap-2 px-2.5 py-2 rounded-md transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1B2230] text-[#F5F7FA]'
                        : 'text-[#C8D0DC] hover:bg-[#161B25]'
                    }`}
                    onClick={() => onSelectItem(item.id)}
                  >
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

      {/* Biblioteca: Canciones / Versículos */}
      <div className="flex flex-col flex-1 min-h-0">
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

        {/* Search & sort */}
        <div className="px-3 pb-2.5 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#6F7A8C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                libraryTab === 'song'
                  ? 'Buscar título, letra o #...'
                  : 'Buscar cita o texto...'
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

        {/* Library list */}
        <div className="flex-1 overflow-y-auto studio-scroll px-2 pb-3">
          {filteredItems.length === 0 ? (
            <div className="py-8 px-4 text-center space-y-3">
              <p className="text-xs text-[#8D98AA]">
                No se encontraron {libraryTab === 'song' ? 'canciones' : 'versículos'}.
              </p>
              <button
                type="button"
                onClick={() => onOpenPasteModal(libraryTab)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#1D2432] text-[#F1F3F6] hover:bg-[#273042] transition-colors cursor-pointer"
              >
                Pegar texto corrido
              </button>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {filteredItems.map((item) => {
                const isSelected = selectedItemId === item.id;
                return (
                  <li
                    key={item.id}
                    onClick={() => onSelectItem(item.id)}
                    onDoubleClick={() => onAddToAgenda(item.id)}
                    className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-md cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#1D2432] text-[#F6F8FA] ring-1 ring-inset ring-[#D9A441]/50'
                        : 'text-[#CBD3DF] hover:bg-[#161B25]'
                    }`}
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
