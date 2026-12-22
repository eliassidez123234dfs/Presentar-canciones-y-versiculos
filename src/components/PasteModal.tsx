import React, { useMemo, useState } from 'react';
import { ClipboardPaste, X } from 'lucide-react';
import { ItemKind, LineAdaptMode } from '../types/worship';
import { DEMO_JAMMED_SONG_TEXT } from '../data/seedLibrary';
import { adaptTextToSlides } from '../utils/textAdapter';

interface PasteModalProps {
  isOpen: boolean;
  defaultKind: ItemKind;
  onClose: () => void;
  onApplyToCurrent: (rawText: string, mode: LineAdaptMode, maxChars: number) => void;
  onCreateNew: (
    title: string,
    kind: ItemKind,
    rawText: string,
    mode: LineAdaptMode,
    maxChars: number
  ) => void;
  hasActiveItem: boolean;
}

export const PasteModal: React.FC<PasteModalProps> = ({
  isOpen,
  defaultKind,
  onClose,
  onApplyToCurrent,
  onCreateNew,
  hasActiveItem,
}) => {
  const [kind, setKind] = useState<ItemKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<LineAdaptMode>('2-lines');
  const [maxChars, setMaxChars] = useState(38);

  const previewSlides = useMemo(
    () =>
      adaptTextToSlides(
        rawText,
        { mode, maxCharsPerLine: maxChars, ignoreOriginalBreaks: true },
        'paste-preview'
      ),
    [rawText, mode, maxChars]
  );

  if (!isOpen) return null;

  const handleLoadSample = () => {
    setKind('song');
    setTitle('Con Gozo Canto Hoy');
    setRawText(DEMO_JAMMED_SONG_TEXT);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#12161E] border border-[#252E3F] rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#1F2633]">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardPaste className="w-4.5 h-4.5 text-[#D9A441] shrink-0" />
            <h3 className="text-base font-semibold text-[#F4F6F9] truncate">
              Pegar texto corrido y adaptar renglones
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#8D98AA] hover:text-[#F1F3F6] hover:bg-[#1D2432] transition-colors cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto studio-scroll grid grid-cols-1 md:grid-cols-2 gap-0 min-h-0">
          {/* Left: Input */}
          <div className="p-5 flex flex-col gap-4 border-b md:border-b-0 md:border-r border-[#1F2633]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-[#0B0E13] rounded-md border border-[#1F2633]">
                <button
                  type="button"
                  onClick={() => setKind('song')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    kind === 'song'
                      ? 'bg-[#1D2432] text-[#F5F7FA]'
                      : 'text-[#8B96A8] hover:text-[#DCE2EC]'
                  }`}
                >
                  Canción
                </button>
                <button
                  type="button"
                  onClick={() => setKind('verse')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    kind === 'verse'
                      ? 'bg-[#1D2432] text-[#F5F7FA]'
                      : 'text-[#8B96A8] hover:text-[#DCE2EC]'
                  }`}
                >
                  Versículo
                </button>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                className="text-xs text-[#D9A441] hover:text-[#ECC26C] transition-colors cursor-pointer"
              >
                Cargar ejemplo pegado
              </button>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'song' ? 'Título de la canción...' : 'Cita bíblica (ej. Salmos 91:1-2)...'
              }
              className="w-full px-3 py-2 text-sm rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#F1F3F6] placeholder-[#687385] focus:outline-none focus:border-[#D9A441]"
            />

            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={8}
              placeholder="Pega aquí la canción o versículo aunque esté todo en un solo renglón. El sistema lo dividirá automáticamente en frases equilibradas de 2 o 3 renglones."
              className="w-full flex-1 min-h-[190px] px-3 py-2.5 text-sm leading-relaxed rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#F1F3F6] placeholder-[#687385] focus:outline-none focus:border-[#D9A441] resize-none"
            />

            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#9BA6B8]">Separar por</span>
                <div className="flex flex-wrap items-center gap-1 p-0.5 bg-[#0B0E13] rounded-md border border-[#1F2633]">
                  {(
                    [
                      ['2-lines', '2 reng.'],
                      ['3-lines', '3 reng.'],
                      ['4-lines', '4 reng.'],
                      ['by-verse', 'Versículo'],
                      ['by-space', 'Espacio'],
                    ] as [LineAdaptMode, string][]
                  ).map(([option, label]) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setMode(option)}
                      className={`px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        mode === option
                          ? 'bg-[#D9A441] text-[#111317]'
                          : 'text-[#9BA6B8] hover:text-[#F1F3F6]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-[#9BA6B8] whitespace-nowrap">
                  Ancho máx. de línea
                </span>
                <input
                  type="range"
                  min={26}
                  max={52}
                  value={maxChars}
                  onChange={(e) => setMaxChars(Number(e.target.value))}
                  className="flex-1 accent-[#D9A441] cursor-pointer"
                />
                <span className="text-xs font-mono tabular-nums text-[#E4E9F1] w-7 text-right">
                  {maxChars}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Live preview of separated slides */}
          <div className="p-5 bg-[#0D1016] flex flex-col min-h-[260px]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[#CBD3DF]">
                Resultado automático
              </span>
              <span className="text-xs text-[#7E899B] tabular-nums">
                {previewSlides.length}{' '}
                {previewSlides.length === 1 ? 'diapositiva' : 'diapositivas'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto studio-scroll space-y-2 pr-1">
              {previewSlides.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center px-4">
                  <p className="text-xs text-[#748094] leading-relaxed">
                    Aquí verás cómo se separa automáticamente tu texto{' '}
                    {mode === 'by-verse'
                      ? 'por versículo.'
                      : mode === 'by-space'
                      ? 'por línea en blanco o doble espacio.'
                      : `en bloques limpios de ${
                          mode === '2-lines' ? '2' : mode === '3-lines' ? '3' : '4'
                        } renglones.`}
                  </p>
                </div>
              ) : (
                previewSlides.map((slide) => (
                  <div
                    key={slide.id}
                    className="p-3 rounded-lg bg-[#141923] border border-[#222A3A]"
                  >
                    <div className="text-[11px] font-mono text-[#D9A441] mb-1">
                      {slide.label}
                    </div>
                    <div className="space-y-0.5 text-[13px] text-[#E6EBF2] leading-snug">
                      {slide.lines.map((line, i) => (
                        <p key={i}>{line.plain}</p>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-3.5 border-t border-[#1F2633] bg-[#10141B]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-md text-[#B2BCD0] hover:text-[#F1F3F6] hover:bg-[#1C2330] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          {hasActiveItem && (
            <button
              type="button"
              disabled={!rawText.trim()}
              onClick={() => {
                onApplyToCurrent(rawText, mode, maxChars);
                onClose();
              }}
              className="px-4 py-2 text-xs font-medium rounded-md bg-[#1D2432] border border-[#303B50] text-[#F1F3F6] hover:bg-[#273144] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Reemplazar en actual
            </button>
          )}
          <button
            type="button"
            disabled={!rawText.trim()}
            onClick={() => {
              onCreateNew(
                title.trim() || (kind === 'song' ? 'Nueva canción' : 'Nuevo versículo'),
                kind,
                rawText,
                mode,
                maxChars
              );
              setTitle('');
              setRawText('');
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] disabled:opacity-40 transition-colors cursor-pointer"
          >
            Crear y proyectar
          </button>
        </div>
      </div>
    </div>
  );
};
