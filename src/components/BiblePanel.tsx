import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BibleVersion, LineAdaptMode } from '../types/worship';
import { parseBibleFile } from '../utils/bibleParser';

interface BiblePanelProps {
  bibles: BibleVersion[];
  selectedBibleId: string;
  onSelectBibleId: (id: string) => void;
  onImportBible: (bible: BibleVersion) => Promise<void>;
  onDeleteBible: (bibleId: string) => Promise<void>;
  onProjectVerse: (reference: string, text: string, versionAbbrev: string, mode: LineAdaptMode) => void;
  onSaveVerseToLibrary: (reference: string, text: string, versionAbbrev: string, addToAgenda: boolean) => void;
  onNotify: (message: string) => void;
}

export const BiblePanel: React.FC<BiblePanelProps> = ({
  bibles,
  selectedBibleId,
  onSelectBibleId,
  onImportBible,
  onDeleteBible,
  onProjectVerse,
  onSaveVerseToLibrary,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeBible = useMemo(
    () => bibles.find((b) => b.id === selectedBibleId) ?? bibles[0],
    [bibles, selectedBibleId]
  );

  const [selectedBookName, setSelectedBookName] = useState<string>('');
  const [selectedChapterNum, setSelectedChapterNum] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [adaptMode, setAdaptMode] = useState<LineAdaptMode>('2-lines');
  const [importing, setImporting] = useState(false);

  const activeBook = useMemo(() => {
    if (!activeBible) return null;
    return (
      activeBible.books.find((b) => b.name === selectedBookName) ??
      activeBible.books[0] ??
      null
    );
  }, [activeBible, selectedBookName]);

  const activeChapter = useMemo(() => {
    if (!activeBook) return null;
    return (
      activeBook.chapters.find((c) => c.number === selectedChapterNum) ??
      activeBook.chapters[0] ??
      null
    );
  }, [activeBook, selectedChapterNum]);

  // Fast local full-text search across selected Bible stored in IndexedDB
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !activeBible) return [];
    const results: { reference: string; text: string }[] = [];
    for (const book of activeBible.books) {
      for (const ch of book.chapters) {
        for (const [vNum, text] of Object.entries(ch.verses)) {
          const ref = `${book.name} ${ch.number}:${vNum}`;
          if (ref.toLowerCase().includes(q) || text.toLowerCase().includes(q)) {
            results.push({ reference: ref, text });
            if (results.length >= 60) return results;
          }
        }
      }
    }
    return results;
  }, [activeBible, searchQuery]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const parsed = await parseBibleFile(file);
      await onImportBible(parsed);
      onSelectBibleId(parsed.id);
      setSelectedBookName(parsed.books[0]?.name ?? '');
      setSelectedChapterNum(parsed.books[0]?.chapters[0]?.number ?? null);
      onNotify(`Biblia "${parsed.name}" guardada (${parsed.totalVerses} versículos)`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo importar el archivo de Biblia'
      );
    } finally {
      setImporting(false);
      event.target.value = '';
    }
  };

  const chapterVerses = activeChapter
    ? Object.entries(activeChapter.verses).sort((a, b) => Number(a[0]) - Number(b[0]))
    : [];

  return (
    <main className="flex flex-col h-full min-h-0 bg-[#0D1016]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.xml,application/json,text/xml"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b border-[#1F2633] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4.5 h-4.5 text-[#D9A441] shrink-0" />
            <h2 className="text-base font-semibold font-display text-[#F5F7FA] truncate">
              Buscador Bíblico Offline
            </h2>
          </div>

          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {importing ? 'Importando...' : 'Importar Biblia (.json / .xml)'}
          </button>
        </div>

        {/* Version selector + search */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={activeBible?.id ?? ''}
            onChange={(e) => {
              onSelectBibleId(e.target.value);
              setSelectedBookName('');
              setSelectedChapterNum(null);
            }}
            aria-label="Versión de la Biblia"
            className="px-3 py-1.5 text-xs rounded-md bg-[#141923] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
          >
            {bibles.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.totalVerses})
              </option>
            ))}
          </select>

          {activeBible && !activeBible.isSample && (
            <button
              type="button"
              onClick={() => onDeleteBible(activeBible.id)}
              className="p-1.5 rounded-md bg-[#18202D] border border-[#263144] text-[#9BA6B8] hover:text-[#F07178] hover:border-[#5B2A32] transition-colors cursor-pointer"
              title="Eliminar versión importada"
              aria-label="Eliminar versión"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="flex items-center gap-0.5 p-0.5 bg-[#0B0E13] rounded-md border border-[#1F2633] ml-auto">
            {(['2-lines', '3-lines'] as LineAdaptMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAdaptMode(mode)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  adaptMode === mode
                    ? 'bg-[#1D2432] text-[#F5F7FA]'
                    : 'text-[#8B96A8] hover:text-[#DCE2EC]'
                }`}
              >
                {mode === '2-lines' ? '2 renglones' : '3 renglones'}
              </button>
            ))}
          </div>
        </div>

        {/* Fast Book / Chapter / Text Search */}
        <div className="grid grid-cols-1 sm:grid-cols-[180px_110px_minmax(0,1fr)] gap-2">
          <select
            value={activeBook?.name ?? ''}
            onChange={(e) => {
              setSelectedBookName(e.target.value);
              const nextBook = activeBible?.books.find((b) => b.name === e.target.value);
              setSelectedChapterNum(nextBook?.chapters[0]?.number ?? null);
              setSearchQuery('');
            }}
            aria-label="Libro"
            className="px-3 py-1.5 text-xs rounded-md bg-[#141923] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
          >
            {activeBible?.books.map((book) => (
              <option key={book.name} value={book.name}>
                {book.name}
              </option>
            ))}
          </select>

          <select
            value={activeChapter?.number ?? ''}
            onChange={(e) => {
              setSelectedChapterNum(Number(e.target.value));
              setSearchQuery('');
            }}
            aria-label="Capítulo"
            className="px-3 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#141923] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
          >
            {activeBook?.chapters.map((ch) => (
              <option key={ch.number} value={ch.number}>
                Cap. {ch.number}
              </option>
            ))}
          </select>

          <div className="relative min-w-0">
            <Search className="w-3.5 h-3.5 text-[#6F7A8C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar palabra o cita (ej. pastor, Juan 3:16)..."
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#F1F3F6] placeholder-[#687385] focus:outline-none focus:border-[#D9A441]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6F7A8C] hover:text-[#D5DCE6] cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Verse list */}
      <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-2">
        {activeBible?.isSample && !searchQuery && (
          <div className="mb-3 px-4 py-2.5 rounded-lg bg-[#161C27] border border-[#263144] text-xs text-[#AEB8C9] leading-relaxed">
            Estás viendo una selección de muestra (<strong className="text-[#F1F3F6] font-medium">RVR1909</strong>). Haz clic en <strong className="text-[#D9A441] font-medium">Importar Biblia (.json / .xml)</strong> para guardar tu versión completa de Reina-Valera 1960 u otra traducción directamente en IndexedDB sin conexión a internet.
          </div>
        )}

        {searchQuery.trim() ? (
          searchResults.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#7E899B]">
              No se encontraron versículos para «{searchQuery}».
            </p>
          ) : (
            searchResults.map((res) => (
              <div
                key={res.reference}
                className="group p-3.5 rounded-lg bg-[#131822] border border-[#222A3A] hover:border-[#39455E] transition-colors flex items-start justify-between gap-4"
              >
                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() =>
                    onProjectVerse(res.reference, res.text, activeBible?.abbrev ?? '', adaptMode)
                  }
                >
                  <div className="text-xs font-semibold text-[#D9A441] mb-1">
                    {res.reference}
                    {activeBible ? ` · ${activeBible.abbrev}` : ''}
                  </div>
                  <p className="text-sm text-[#E9EDF3] leading-relaxed">{res.text}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onProjectVerse(res.reference, res.text, activeBible?.abbrev ?? '', adaptMode)
                    }
                    className="p-2 rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors cursor-pointer"
                    title="Proyectar en el video beam"
                    aria-label="Proyectar versículo"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveVerseToLibrary(res.reference, res.text, activeBible?.abbrev ?? '', true)
                    }
                    className="p-2 rounded-md bg-[#1B2230] text-[#CBD3DF] hover:bg-[#273144] transition-colors cursor-pointer"
                    title="Guardar y agregar a la agenda"
                    aria-label="Agregar a agenda"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )
        ) : chapterVerses.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#7E899B]">
            Selecciona un libro y capítulo para explorar los versículos.
          </p>
        ) : (
          chapterVerses.map(([vNum, text]) => {
            const ref = `${activeBook?.name ?? ''} ${activeChapter?.number ?? ''}:${vNum}`;
            return (
              <div
                key={ref}
                className="group p-3.5 rounded-lg bg-[#131822] border border-[#222A3A] hover:border-[#39455E] transition-colors flex items-start justify-between gap-4"
              >
                <div
                  className="flex-1 min-w-0 cursor-pointer flex gap-3"
                  onClick={() =>
                    onProjectVerse(ref, text, activeBible?.abbrev ?? '', adaptMode)
                  }
                >
                  <span className="text-xs font-mono tabular-nums text-[#D9A441] font-semibold pt-0.5 w-6 shrink-0">
                    {vNum}
                  </span>
                  <p className="text-sm text-[#E9EDF3] leading-relaxed">{text}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onProjectVerse(ref, text, activeBible?.abbrev ?? '', adaptMode)
                    }
                    className="p-2 rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors cursor-pointer"
                    title="Proyectar ahora en el video beam"
                    aria-label="Proyectar versículo"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveVerseToLibrary(ref, text, activeBible?.abbrev ?? '', true)
                    }
                    className="p-2 rounded-md bg-[#1B2230] text-[#CBD3DF] hover:bg-[#273144] transition-colors cursor-pointer"
                    title="Guardar y agregar a la agenda"
                    aria-label="Agregar a agenda"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
};
