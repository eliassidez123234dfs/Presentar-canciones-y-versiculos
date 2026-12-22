import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CloudDownload,
  Loader2,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BibleBook, BibleChapter, BibleVersion, LineAdaptMode } from '../types/worship';
import { parseBibleFile } from '../utils/bibleParser';
import { findBibleSuggestions } from '../utils/bibleSearch';
import {
  AvailableSpanishBible,
  downloadSpanishBible,
  SPANISH_BIBLE_CATALOG,
} from '../utils/bibleApi';

interface BiblePanelProps {
  bibles: BibleVersion[];
  selectedBibleId: string;
  onSelectBibleId: (id: string) => void;
  onImportBible: (bible: BibleVersion) => Promise<void>;
  onDeleteBible: (bibleId: string) => Promise<void>;
  onProjectVerse: (reference: string, text: string, versionAbbrev: string, mode: LineAdaptMode) => void;
  onSaveVerseToLibrary: (reference: string, text: string, versionAbbrev: string, addToAgenda: boolean) => void;
  onLoadPassage: (
    bible: BibleVersion,
    book: BibleBook,
    chapter: BibleChapter,
    verseStart?: number,
    verseEnd?: number,
    mode?: LineAdaptMode
  ) => void;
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
  onLoadPassage,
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
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [downloadingSlug, setDownloadingSlug] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const installedIds = useMemo(() => new Set(bibles.map((b) => b.id)), [bibles]);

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

  const quickSuggestions = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return [];
    return findBibleSuggestions(bibles, selectedBibleId, q, 12);
  }, [bibles, selectedBibleId, searchQuery]);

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

  const handleDownloadBible = async (meta: AvailableSpanishBible) => {
    if (downloadingSlug) return;
    setDownloadingSlug(meta.slug);
    setDownloadStatus(`Descargando ${meta.shortLabel}...`);
    try {
      const parsed = await downloadSpanishBible(meta, (status) => {
        setDownloadStatus(status);
      });
      await onImportBible(parsed);
      onSelectBibleId(parsed.id);
      setSelectedBookName(parsed.books[0]?.name ?? '');
      setSelectedChapterNum(parsed.books[0]?.chapters[0]?.number ?? null);
      onNotify(`${meta.name} guardada offline (${parsed.totalVerses.toLocaleString('es')} versículos)`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : `No se pudo descargar ${meta.name}`
      );
    } finally {
      setDownloadingSlug(null);
      setDownloadStatus(null);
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
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#1F2633] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4.5 h-4.5 text-[#D9A441] shrink-0" />
            <h2 className="text-base font-semibold font-display text-[#F5F7FA] truncate">
              Buscador Bíblico Offline
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCatalogOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CloudDownload className="w-3.5 h-3.5" />
              Descargar Biblias
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#18202D] border border-[#293347] text-[#E6EBF2] hover:bg-[#222C3E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing ? 'Importando...' : 'Subir JSON / XML'}
            </button>
          </div>
        </div>

        {/* Version selector + adapt toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeBible?.id ?? ''}
            onChange={(e) => {
              onSelectBibleId(e.target.value);
              setSelectedBookName('');
              setSelectedChapterNum(null);
            }}
            aria-label="Versión de la Biblia"
            className="flex-1 sm:flex-none max-w-full px-3 py-2 text-xs rounded-md bg-[#141923] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
          >
            {bibles.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.totalVerses.toLocaleString('es')})
              </option>
            ))}
          </select>

          {activeBible && !activeBible.isSample && (
            <button
              type="button"
              onClick={() => onDeleteBible(activeBible.id)}
              className="p-2 rounded-md bg-[#18202D] border border-[#263144] text-[#9BA6B8] hover:text-[#F07178] hover:border-[#5B2A32] transition-colors cursor-pointer"
              title="Eliminar versión descargada"
              aria-label="Eliminar versión"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="flex flex-wrap items-center gap-0.5 p-0.5 bg-[#0B0E13] rounded-md border border-[#1F2633] sm:ml-auto">
            {(
              [
                ['2-lines', '2 renglones'],
                ['3-lines', '3 renglones'],
                ['by-verse', 'Por versículo'],
                ['by-space', 'Por espacio'],
              ] as [LineAdaptMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAdaptMode(mode)}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  adaptMode === mode
                    ? 'bg-[#1D2432] text-[#F5F7FA]'
                    : 'text-[#8B96A8] hover:text-[#DCE2EC]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeBible && activeBook && activeChapter && (
            <button
              type="button"
              onClick={() =>
                onLoadPassage(activeBible, activeBook, activeChapter, undefined, undefined, adaptMode)
              }
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#1D2432] border border-[#344056] text-[#F5C463] hover:bg-[#263044] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Abrir todo el capítulo en el Editor y Diapositivas"
            >
              Abrir capítulo en Editor
            </button>
          )}
        </div>

        {/* Book / Chapter / Search */}
        <div className="grid grid-cols-1 sm:grid-cols-[170px_108px_minmax(0,1fr)] gap-2">
          <select
            value={activeBook?.name ?? ''}
            onChange={(e) => {
              setSelectedBookName(e.target.value);
              const nextBook = activeBible?.books.find((b) => b.name === e.target.value);
              setSelectedChapterNum(nextBook?.chapters[0]?.number ?? null);
              setSearchQuery('');
            }}
            aria-label="Libro"
            className="px-3 py-2 text-xs rounded-md bg-[#141923] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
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
            className="px-3 py-2 text-xs font-mono tabular-nums rounded-md bg-[#141923] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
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
              onKeyDown={(e) => {
                if (e.key === 'Enter' && quickSuggestions.length > 0) {
                  e.preventDefault();
                  const first = quickSuggestions[0];
                  const targetBible = bibles.find((b) => b.id === first.bibleId);
                  const targetChapter = first.chapter ?? first.book.chapters[0];
                  if (targetBible && targetChapter) {
                    onSelectBibleId(targetBible.id);
                    onLoadPassage(
                      targetBible,
                      first.book,
                      targetChapter,
                      first.verseStart,
                      first.verseEnd,
                      adaptMode
                    );
                  }
                }
              }}
              placeholder="Ej: jua 3:16, sal 23, fil o palabra..."
              className="w-full pl-8 pr-7 py-2 text-xs rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#F1F3F6] placeholder-[#687385] focus:outline-none focus:border-[#D9A441]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6F7A8C] hover:text-[#D5DCE6] cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Fast 3-4 letter disambiguated suggestions across all installed Bibles */}
        {quickSuggestions.length > 0 && (
          <div className="pt-1 flex flex-wrap gap-1.5">
            {quickSuggestions.map((sug, idx) => (
              <button
                key={`${sug.bibleId}-${sug.label}-${idx}`}
                type="button"
                onClick={() => {
                  const targetBible = bibles.find((b) => b.id === sug.bibleId);
                  const targetChapter = sug.chapter ?? sug.book.chapters[0];
                  if (targetBible && targetChapter) {
                    onSelectBibleId(targetBible.id);
                    setSelectedBookName(sug.book.name);
                    setSelectedChapterNum(targetChapter.number);
                    setSearchQuery('');
                    onLoadPassage(
                      targetBible,
                      sug.book,
                      targetChapter,
                      sug.verseStart,
                      sug.verseEnd,
                      adaptMode
                    );
                  }
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#141A24] border border-[#263144] hover:border-[#D9A441] text-[11px] text-[#E6EBF2] transition-colors cursor-pointer"
                title={sug.previewText}
              >
                <span className="font-medium">{sug.label}</span>
                <span className="font-mono text-[10px] text-[#E8B85B]">{sug.bibleAbbrev}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Downloadable Spanish Bible Catalog (free public API -> IndexedDB offline cache) */}
      {catalogOpen && (
        <div className="border-b border-[#1F2633] bg-[#10151E] px-4 sm:px-5 py-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-[#F4F6F9]">
                Catálogo gratuito de Biblias en español (caché offline en IndexedDB)
              </h3>
              <p className="text-[11px] text-[#8D98AA] mt-0.5">
                Fuente pública Bolls Life API (sin clave). Se descargan una sola vez (~7 MB) y quedan disponibles sin internet ni costos de Firebase.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCatalogOpen(false)}
              className="p-1.5 rounded text-[#8D98AA] hover:text-[#F1F3F6] cursor-pointer shrink-0"
              aria-label="Cerrar catálogo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {downloadStatus && (
            <div className="flex items-center gap-2 text-xs text-[#F5C463]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{downloadStatus}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {SPANISH_BIBLE_CATALOG.map((item) => {
              const isInstalled = installedIds.has(`api-${item.slug.toLowerCase()}`);
              const isDownloading = downloadingSlug === item.slug;

              return (
                <div
                  key={item.slug}
                  className="p-3 rounded-lg bg-[#141A24] border border-[#232C3D] flex flex-col justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4F6F9] truncate">
                        {item.name}
                      </span>
                      <span className="text-[10px] font-mono text-[#D9A441] shrink-0">
                        {item.shortLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8D98AA] mt-1 leading-snug">
                      {item.description}
                    </p>
                  </div>

                  {isInstalled ? (
                    <div className="flex items-center justify-between text-[11px] text-[#6EE7B7]">
                      <span className="flex items-center gap-1 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        Guardada offline
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBibleId(`api-${item.slug.toLowerCase()}`);
                          setCatalogOpen(false);
                        }}
                        className="text-[#CBD3DF] hover:text-white underline underline-offset-2 cursor-pointer"
                      >
                        Usar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(downloadingSlug)}
                      onClick={() => handleDownloadBible(item)}
                      className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F2736] border border-[#313D54] text-[#F1F3F6] hover:bg-[#D9A441] hover:text-[#111317] hover:border-[#D9A441] disabled:opacity-45 transition-colors cursor-pointer"
                    >
                      {isDownloading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Descargando...
                        </>
                      ) : (
                        <>
                          <CloudDownload className="w-3.5 h-3.5" />
                          Importar ahora
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Verse list */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 sm:p-5 space-y-2">
        {activeBible?.isSample && !searchQuery && !catalogOpen && (
          <div className="mb-3 px-4 py-3 rounded-lg bg-[#161C27] border border-[#263144] flex flex-wrap items-center justify-between gap-3 text-xs text-[#AEB8C9]">
            <span className="leading-relaxed">
              Estás viendo la muestra <strong className="text-[#F1F3F6] font-medium">RVR1909</strong>. Descarga gratis <strong className="text-[#F1F3F6] font-medium">Reina-Valera 1960, NTV, LBLA</strong> y más para tenerlas completas sin internet.
            </span>
            <button
              type="button"
              onClick={() => setCatalogOpen(true)}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver Biblias gratis
            </button>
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
                className="group p-3.5 rounded-lg bg-[#131822] border border-[#222A3A] hover:border-[#39455E] transition-colors flex items-start justify-between gap-3"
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
                    className="p-2.5 rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors cursor-pointer"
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
                    className="p-2.5 rounded-md bg-[#1B2230] text-[#CBD3DF] hover:bg-[#273144] transition-colors cursor-pointer"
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
                className="group p-3.5 rounded-lg bg-[#131822] border border-[#222A3A] hover:border-[#39455E] transition-colors flex items-start justify-between gap-3"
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
                    className="p-2.5 rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors cursor-pointer"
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
                    className="p-2.5 rounded-md bg-[#1B2230] text-[#CBD3DF] hover:bg-[#273144] transition-colors cursor-pointer"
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
