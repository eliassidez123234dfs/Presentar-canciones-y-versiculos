import React, { useRef, useState } from 'react';
import {
  FileText,
  Film,
  Images,
  Trash2,
  Upload,
} from 'lucide-react';
import { PresentationDeck } from '../types/worship';
import {
  loadImageSequencePresentation,
  loadPdfPresentation,
} from '../utils/pdfLoader';

interface PresentationPanelProps {
  decks: PresentationDeck[];
  activeDeckId: string | null;
  liveDeckId: string | null;
  liveSlideIndex: number;
  onAddDeck: (deck: PresentationDeck) => void;
  onSelectDeck: (deckId: string) => void;
  onRemoveDeck: (deckId: string) => void;
  onProjectDeckSlide: (deck: PresentationDeck, slideIndex: number) => void;
  onAddVideoFile: (file: File) => void;
  onNotify: (message: string) => void;
}

export const PresentationPanel: React.FC<PresentationPanelProps> = ({
  decks,
  activeDeckId,
  liveDeckId,
  liveSlideIndex,
  onAddDeck,
  onSelectDeck,
  onRemoveDeck,
  onProjectDeckSlide,
  onAddVideoFile,
  onNotify,
}) => {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imagesInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<string | null>(null);

  const activeDeck = decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null;

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoadingStatus('Procesando PDF...');
    try {
      const deck = await loadPdfPresentation(file, (curr, total) => {
        setLoadingStatus(`Renderizando página ${curr} de ${total}...`);
      });
      onAddDeck(deck);
      onSelectDeck(deck.id);
      onNotify(`PDF cargado en sesión (${deck.slides.length} diapositivas)`);
    } catch {
      onNotify('No se pudo leer el archivo PDF');
    } finally {
      setLoadingStatus(null);
      event.target.value = '';
    }
  };

  const handleImagesUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    setLoadingStatus('Cargando imágenes...');
    try {
      const deck = await loadImageSequencePresentation(files);
      if (deck.slides.length === 0) {
        onNotify('No se seleccionaron imágenes válidas');
      } else {
        onAddDeck(deck);
        onSelectDeck(deck.id);
        onNotify(`Secuencia lista (${deck.slides.length} imágenes)`);
      }
    } catch {
      onNotify('No se pudieron cargar las imágenes');
    } finally {
      setLoadingStatus(null);
      event.target.value = '';
    }
  };

  return (
    <main className="flex flex-col h-full min-h-0 bg-[#0D1016]">
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handlePdfUpload}
        className="hidden"
      />
      <input
        ref={imagesInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleImagesUpload}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onAddVideoFile(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b border-[#1F2633] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold font-display text-[#F5F7FA]">
              Presentaciones de la sesión
            </h2>
            <p className="text-xs text-[#8D98AA] mt-0.5">
              Solo lectura temporal · No se guardan permanentemente al cerrar el navegador
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(loadingStatus)}
              onClick={() => pdfInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Cargar PDF (PowerPoint)
            </button>
            <button
              type="button"
              disabled={Boolean(loadingStatus)}
              onClick={() => imagesInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#18202D] border border-[#293347] text-[#E6EBF2] hover:bg-[#222C3E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Images className="w-3.5 h-3.5" />
              Imágenes
            </button>
            <button
              type="button"
              disabled={Boolean(loadingStatus)}
              onClick={() => videoInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#18202D] border border-[#293347] text-[#E8B85B] hover:bg-[#222C3E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              Video
            </button>
          </div>
        </div>

        {/* Loaded session decks */}
        {decks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {decks.map((deck) => {
              const isSelected = activeDeck?.id === deck.id;
              return (
                <div
                  key={deck.id}
                  onClick={() => onSelectDeck(deck.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#1D2432] border-[#D9A441] text-[#F5F7FA]'
                      : 'bg-[#131822] border-[#232B3A] text-[#AEB8C9] hover:text-[#F1F3F6]'
                  }`}
                >
                  <span className="truncate max-w-[180px] font-medium">{deck.name}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#7E899B]">
                    {deck.slides.length}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveDeck(deck.id);
                    }}
                    className="text-[#7E899B] hover:text-[#F07178] cursor-pointer"
                    aria-label="Cerrar presentación"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-5">
        {loadingStatus ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2">
            <p className="text-sm font-medium text-[#F1F3F6]">{loadingStatus}</p>
            <p className="text-xs text-[#8D98AA]">
              Las páginas se preparan en memoria para proyectarlas con nitidez en el video beam.
            </p>
          </div>
        ) : !activeDeck ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12 border border-dashed border-[#273144] rounded-xl">
            <Upload className="w-7 h-7 text-[#D9A441] mb-3" />
            <h3 className="text-sm font-semibold text-[#F1F3F6] mb-1.5">
              Carga una presentación PDF o imágenes secuenciales
            </h3>
            <p className="text-xs text-[#8D98AA] max-w-md leading-relaxed mb-5">
              Exporta tu PowerPoint, Keynote o Canva a formato <strong className="text-[#CBD3DF] font-medium">.PDF</strong> y ábrelo aquí para proyectar anuncios, sermones o estudios sin ocupar la base de datos permanente.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors cursor-pointer"
              >
                Seleccionar archivo PDF
              </button>
              <button
                type="button"
                onClick={() => imagesInputRef.current?.click()}
                className="px-4 py-2 text-xs font-medium rounded-md bg-[#19202D] border border-[#2A3346] text-[#F1F3F6] hover:bg-[#222B3C] transition-colors cursor-pointer"
              >
                Seleccionar imágenes
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeDeck.slides.map((slide, idx) => {
              const isLive = liveDeckId === activeDeck.id && liveSlideIndex === idx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => onProjectDeckSlide(activeDeck, idx)}
                  className={`group text-left rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                    isLive
                      ? 'border-[#D9A441] ring-1 ring-[#D9A441]'
                      : 'border-[#232C3D] hover:border-[#3D4B66]'
                  }`}
                >
                  <div className="aspect-video w-full bg-black overflow-hidden">
                    <img
                      src={slide.imageUrl}
                      alt={slide.label}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="px-3 py-2 bg-[#131822] flex items-center justify-between text-xs">
                    <span className={isLive ? 'text-[#E8B85B] font-semibold' : 'text-[#D6DCE6]'}>
                      {slide.label}
                    </span>
                    {isLive && <span className="text-[11px] text-[#E8B85B]">En vivo</span>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
};
