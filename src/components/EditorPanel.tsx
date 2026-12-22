import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  ArrowDownToLine,
  ClipboardPaste,
  Combine,
  Copy,
  Image as ImageIcon,
  Scissors,
  Trash2,
  Upload,
  WrapText,
} from 'lucide-react';
import {
  LineAdaptMode,
  ProjectionFontFamily,
  ProjectionStyle,
  Slide,
  WorshipItem,
} from '../types/worship';
import { BACKGROUND_PRESETS } from '../data/seedLibrary';
import { isLikelySingleLineJammed } from '../utils/textAdapter';

type EditorTab = 'lyrics' | 'style' | 'details';

interface EditorPanelProps {
  item: WorshipItem | null;
  slides: Slide[];
  globalStyle: ProjectionStyle;
  onUpdateItem: (updated: WorshipItem) => void;
  onDuplicateItem: (item: WorshipItem) => void;
  onDeleteItem: (itemId: string) => void;
  onUpdateGlobalStyle: (patch: Partial<ProjectionStyle>) => void;
  onSplitSlideAtLine: (slideId: string, lineIndex: number) => void;
  onMergeSlideWithNext: (slideId: string) => void;
  onOpenPasteModal: () => void;
  onCreateNew: (kind: 'song' | 'verse') => void;
}

export const EditorPanel: React.FC<EditorPanelProps> = ({
  item,
  slides,
  globalStyle,
  onUpdateItem,
  onDuplicateItem,
  onDeleteItem,
  onUpdateGlobalStyle,
  onSplitSlideAtLine,
  onMergeSlideWithNext,
  onOpenPasteModal,
  onCreateNew,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('lyrics');
  const [lyricsSubView, setLyricsSubView] = useState<'text' | 'visual'>('text');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!item) {
    return (
      <main className="flex flex-col items-center justify-center h-full bg-[#0D1016] px-8 text-center">
        <h2 className="text-lg font-semibold text-[#F1F3F6] mb-2">
          Selecciona una canción o versículo
        </h2>
        <p className="text-sm text-[#8B96A8] max-w-md mb-6 leading-relaxed">
          Elige un elemento de la biblioteca o crea uno nuevo. Si pegas texto todo en un solo renglón, LumenCulto lo adaptará automáticamente a 2 o 3 renglones.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onCreateNew('song')}
            className="px-4 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors cursor-pointer"
          >
            Nueva canción
          </button>
          <button
            type="button"
            onClick={() => onCreateNew('verse')}
            className="px-4 py-2 text-xs font-medium rounded-md bg-[#19202D] border border-[#2A3346] text-[#F1F3F6] hover:bg-[#222B3C] transition-colors cursor-pointer"
          >
            Nuevo versículo
          </button>
        </div>
      </main>
    );
  }

  const effectiveStyle: ProjectionStyle = {
    ...globalStyle,
    ...(item.styleOverride ?? {}),
  };

  const isJammed = isLikelySingleLineJammed(item.rawText);

  const handleAdaptModeChange = (mode: LineAdaptMode) => {
    onUpdateItem({
      ...item,
      adaptSettings: {
        ...item.adaptSettings,
        mode,
      },
      updatedAt: Date.now(),
    });
  };

  const handleInsertBreakAtCursor = () => {
    const el = textareaRef.current;
    const text = item.rawText;
    if (!el) {
      onUpdateItem({
        ...item,
        rawText: `${text}\n\n---\n\n`,
        adaptSettings: { ...item.adaptSettings, mode: 'manual' },
        updatedAt: Date.now(),
      });
      return;
    }

    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const marker = '\n\n---\n\n';
    const nextText = text.slice(0, start) + marker + text.slice(end);
    onUpdateItem({
      ...item,
      rawText: nextText,
      adaptSettings: {
        ...item.adaptSettings,
        mode: item.adaptSettings.mode === 'manual' ? 'manual' : item.adaptSettings.mode,
        ignoreOriginalBreaks: false,
      },
      updatedAt: Date.now(),
    });
    requestAnimationFrame(() => {
      el.focus();
      const nextPos = start + marker.length;
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleInsertSection = (label: string) => {
    const el = textareaRef.current;
    const text = item.rawText;
    const insert = `\n[${label}]\n`;
    const pos = el?.selectionStart ?? text.length;
    const nextText = (text.slice(0, pos) + insert + text.slice(pos)).replace(/^\n+/, '');
    onUpdateItem({ ...item, rawText: nextText, updatedAt: Date.now() });
    requestAnimationFrame(() => el?.focus());
  };

  const handleStylePatch = (patch: Partial<ProjectionStyle>, applyGlobal = false) => {
    if (applyGlobal) {
      onUpdateGlobalStyle(patch);
      if (item.styleOverride) {
        const nextOverride = { ...item.styleOverride };
        for (const key of Object.keys(patch) as (keyof ProjectionStyle)[]) {
          delete nextOverride[key];
        }
        onUpdateItem({
          ...item,
          styleOverride: Object.keys(nextOverride).length > 0 ? nextOverride : undefined,
          updatedAt: Date.now(),
        });
      }
      return;
    }

    onUpdateItem({
      ...item,
      styleOverride: {
        ...(item.styleOverride ?? {}),
        ...patch,
      },
      updatedAt: Date.now(),
    });
  };

  const handleCustomBgUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleStylePatch(
          { backgroundId: 'custom', customBackgroundUrl: reader.result, scrimOpacity: 0.42 },
          false
        );
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <main className="flex flex-col h-full min-h-0 bg-[#0D1016]">
      {/* Item Header */}
      <div className="px-5 pt-4 pb-3 border-b border-[#1F2633] space-y-3">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={item.number}
            onChange={(e) =>
              onUpdateItem({ ...item, number: e.target.value, updatedAt: Date.now() })
            }
            placeholder="#"
            aria-label="Número"
            className="w-16 px-2.5 py-1.5 text-sm font-mono tabular-nums text-center rounded-md bg-[#141923] border border-[#232B3A] text-[#D9A441] focus:outline-none focus:border-[#D9A441] shrink-0"
          />
          <input
            type="text"
            value={item.title}
            onChange={(e) =>
              onUpdateItem({ ...item, title: e.target.value, updatedAt: Date.now() })
            }
            placeholder={
              item.kind === 'song' ? 'Título de la canción...' : 'Cita bíblica (ej. Salmos 23:1-4)...'
            }
            className="flex-1 min-w-0 px-3 py-1.5 text-base font-semibold font-display rounded-md bg-transparent border border-transparent hover:border-[#232B3A] focus:bg-[#141923] focus:border-[#D9A441] text-[#F5F7FA] focus:outline-none transition-colors"
          />
          <span className="text-xs text-[#7E899B] whitespace-nowrap shrink-0 hidden sm:inline">
            {item.kind === 'song' ? 'Canción' : 'Versículo'}
          </span>
        </div>

        {/* Center Tabs */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 text-[13px] font-medium">
            {(
              [
                ['lyrics', 'Letra y adaptación'],
                ['style', 'Fondo y estilo'],
                ['details', 'Detalles'],
              ] as [EditorTab, string][]
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`pb-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tabKey
                    ? 'border-[#D9A441] text-[#F6F8FA]'
                    : 'border-transparent text-[#8B96A8] hover:text-[#DCE2EC]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'lyrics' && (
            <button
              type="button"
              onClick={onOpenPasteModal}
              className="flex items-center gap-1.5 text-xs font-medium text-[#D9A441] hover:text-[#EBBF64] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Pegar texto corrido
            </button>
          )}
        </div>
      </div>

      {/* Tab Body */}
      {activeTab === 'lyrics' && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Grouped Toolbar: Separación · Ajuste · Edición */}
          <div className="px-4 sm:px-5 py-3 bg-[#11161F] border-b border-[#1F2633] space-y-2.5">
            {/* Row 1: Separación */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7E899B] whitespace-nowrap">
                  Separación
                </span>
                <div className="flex flex-wrap items-center gap-0.5 p-0.5 bg-[#0B0E13] rounded-md border border-[#1F2633]">
                  {(
                    [
                      ['2-lines', '2 renglones'],
                      ['3-lines', '3 renglones'],
                      ['4-lines', '4 renglones'],
                      ['by-verse', 'Por versículo'],
                      ['by-space', 'Por espacio'],
                      ['manual', 'Manual'],
                    ] as [LineAdaptMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleAdaptModeChange(mode)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        item.adaptSettings.mode === mode
                          ? 'bg-[#D9A441] text-[#111317]'
                          : 'text-[#9BA6B8] hover:text-[#F1F3F6]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {item.adaptSettings.mode === 'by-space' && (
                  <span className="text-[11px] text-[#8D98AA]">
                    Línea en blanco o doble espacio
                  </span>
                )}
                {item.adaptSettings.mode === 'by-verse' && (
                  <span className="text-[11px] text-[#8D98AA]">
                    1 versículo por diapositiva
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {item.adaptSettings.mode !== 'manual' && (
                  <div className="flex items-center gap-2 text-xs text-[#9BA6B8]">
                    <span className="whitespace-nowrap">Ancho</span>
                    <input
                      type="range"
                      min={26}
                      max={52}
                      value={item.adaptSettings.maxCharsPerLine}
                      onChange={(e) =>
                        onUpdateItem({
                          ...item,
                          adaptSettings: {
                            ...item.adaptSettings,
                            maxCharsPerLine: Number(e.target.value),
                          },
                          updatedAt: Date.now(),
                        })
                      }
                      className="w-20 accent-[#D9A441] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[#E4E9F1] w-5 text-right">
                      {item.adaptSettings.maxCharsPerLine}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleStylePatch({ showChords: !effectiveStyle.showChords }, true)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    effectiveStyle.showChords
                      ? 'bg-[#2C2515] border-[#D9A441] text-[#F5C463]'
                      : 'bg-[#0B0E13] border-[#232B3A] text-[#9BA6B8] hover:text-[#F1F3F6]'
                  }`}
                  title="Mostrar u ocultar acordes sobre la letra en el video beam"
                >
                  #b Acordes
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Edición (separated cleanly from Separación) */}
          <div className="px-4 sm:px-5 py-2.5 border-b border-[#1F2633]/80 bg-[#0E1219] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7E899B] mr-1 whitespace-nowrap">
                Edición
              </span>
              <button
                type="button"
                onClick={handleInsertBreakAtCursor}
                className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-[#161C27] border border-[#242D3E] text-[#CFD6E2] hover:bg-[#1E2634] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Insertar salto de diapositiva manual en el cursor"
              >
                <Scissors className="w-3.5 h-3.5 text-[#D9A441]" />
                Dividir aquí (---)
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateItem({
                    ...item,
                    adaptSettings: {
                      ...item.adaptSettings,
                      ignoreOriginalBreaks: !item.adaptSettings.ignoreOriginalBreaks,
                    },
                    updatedAt: Date.now(),
                  })
                }
                className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  item.adaptSettings.ignoreOriginalBreaks
                    ? 'bg-[#232A38] border-[#D9A441]/60 text-[#F4E1B6]'
                    : 'bg-[#161C27] border-[#242D3E] text-[#A9B3C4] hover:text-[#F1F3F6]'
                }`}
                title="Re-dividir todo ignorando saltos de línea mal pegados"
              >
                <WrapText className="w-3.5 h-3.5" />
                Re-flujo continuo
              </button>
              <div className="hidden xl:flex items-center gap-1 pl-2 ml-1 border-l border-[#1F2633]">
                {['Verso', 'Coro', 'Puente'].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => handleInsertSection(sec)}
                    className="px-2 py-1 text-[11px] rounded text-[#8D98AA] hover:text-[#F1F3F6] hover:bg-[#19202D] transition-colors cursor-pointer"
                  >
                    + {sec}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#7E899B] hidden sm:inline">Vista</span>
              <div className="flex items-center gap-0.5 p-0.5 bg-[#0A0D12] rounded-md border border-[#1F2633]">
                <button
                  type="button"
                  onClick={() => setLyricsSubView('text')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lyricsSubView === 'text'
                      ? 'bg-[#1D2432] text-[#F1F3F6]'
                      : 'text-[#8B96A8] hover:text-[#DCE2EC]'
                  }`}
                >
                  Texto
                </button>
                <button
                  type="button"
                  onClick={() => setLyricsSubView('visual')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lyricsSubView === 'visual'
                      ? 'bg-[#1D2432] text-[#F1F3F6]'
                      : 'text-[#8B96A8] hover:text-[#DCE2EC]'
                  }`}
                >
                  Visual
                </button>
              </div>
            </div>
          </div>

          {/* Smart contextual notice when user pastes one single jammed line */}
          {isJammed && item.adaptSettings.mode === 'manual' && (
            <div className="mx-5 mt-3 px-4 py-2.5 rounded-lg bg-[#241E12] border border-[#614C22] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#F1DCB0]">
                Detectamos un renglón muy largo. Puedes separarlo automáticamente:
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateItem({
                      ...item,
                      adaptSettings: {
                        ...item.adaptSettings,
                        mode: '2-lines',
                        ignoreOriginalBreaks: true,
                      },
                      updatedAt: Date.now(),
                    })
                  }
                  className="px-2.5 py-1 rounded bg-[#D9A441] text-[#111317] font-semibold cursor-pointer"
                >
                  2 renglones
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateItem({
                      ...item,
                      adaptSettings: {
                        ...item.adaptSettings,
                        mode: '3-lines',
                        ignoreOriginalBreaks: true,
                      },
                      updatedAt: Date.now(),
                    })
                  }
                  className="px-2.5 py-1 rounded bg-[#3A301B] text-[#F5E1B8] font-medium cursor-pointer"
                >
                  3 renglones
                </button>
              </div>
            </div>
          )}

          {/* Main lyrics body */}
          {lyricsSubView === 'text' ? (
            <div className="flex-1 flex flex-col min-h-0 p-5">
              <textarea
                ref={textareaRef}
                value={item.rawText}
                onChange={(e) =>
                  onUpdateItem({ ...item, rawText: e.target.value, updatedAt: Date.now() })
                }
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleInsertBreakAtCursor();
                  }
                }}
                spellCheck={false}
                placeholder="Escribe o pega aquí la canción o versículo. Usa [Verso 1], [Coro] o líneas con --- para separar secciones. Usa [G], [C], [D] antes de una palabra para colocar acordes."
                className="flex-1 w-full min-h-[240px] p-4 rounded-lg bg-[#12161F] border border-[#222A3A] text-[15px] leading-[1.75] text-[#F2F4F8] placeholder-[#687385] focus:outline-none focus:border-[#D9A441] resize-none studio-scroll font-sans"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7E899B]">
                <span>
                  <span className="font-mono text-[#CBD3DF]">Ctrl+Enter</span> o <span className="font-mono text-[#CBD3DF]">---</span> divide diapositiva · <span className="font-mono text-[#F5C463]">[G]</span> acorde
                </span>
                <span className="tabular-nums">
                  {slides.length} {slides.length === 1 ? 'diapositiva generada' : 'diapositivas generadas'}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-3">
              <p className="text-xs text-[#94A0B4] mb-2">
                Haz clic en <strong className="text-[#F1F3F6] font-medium">Separar aquí</strong> entre cualquier par de renglones para dividir manualmente la diapositiva, o en <strong className="text-[#F1F3F6] font-medium">Unir</strong> para juntarla con la siguiente.
              </p>
              {slides.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#7E899B]">
                  No hay líneas para separar todavía.
                </div>
              ) : (
                slides.map((slide, sIdx) => (
                  <div
                    key={slide.id}
                    className="rounded-lg bg-[#131822] border border-[#232C3D] p-4"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-mono text-[#D9A441] font-medium">
                        {slide.label}
                      </span>
                      {sIdx < slides.length - 1 && (
                        <button
                          type="button"
                          onClick={() => onMergeSlideWithNext(slide.id)}
                          className="flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-[#1B2331] hover:bg-[#263044] text-[#CBD3DF] transition-colors cursor-pointer"
                        >
                          <Combine className="w-3 h-3" />
                          Unir con siguiente
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      {slide.lines.map((line, lIdx) => (
                        <React.Fragment key={lIdx}>
                          <div className="px-3 py-1.5 rounded bg-[#0E1219] text-[14px] text-[#EEF1F6]">
                            {effectiveStyle.showChords &&
                            line.segments.some((s) => Boolean(s.chord)) ? (
                              <div className="flex flex-wrap items-end gap-y-1">
                                {line.segments.map((seg, segIdx) => (
                                  <span
                                    key={segIdx}
                                    className="inline-flex flex-col items-start"
                                  >
                                    <span className="text-[11px] font-mono text-[#F5C463] leading-none mb-0.5 min-h-[1em]">
                                      {seg.chord || '\u00A0'}
                                    </span>
                                    <span>{seg.text.replace(/ /g, '\u00A0') || '\u00A0'}</span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span>{line.plain}</span>
                            )}
                          </div>

                          {lIdx < slide.lines.length - 1 && (
                            <div className="flex items-center gap-2 py-0.5">
                              <div className="flex-1 h-px border-t border-dashed border-[#2C374D]" />
                              <button
                                type="button"
                                onClick={() => onSplitSlideAtLine(slide.id, lIdx + 1)}
                                className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded text-[#9BA6B8] hover:text-[#111317] hover:bg-[#D9A441] transition-colors cursor-pointer"
                              >
                                <Scissors className="w-3 h-3" />
                                Separar aquí
                              </button>
                              <div className="flex-1 h-px border-t border-dashed border-[#2C374D]" />
                            </div>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'style' && (
        <div className="flex-1 overflow-y-auto studio-scroll p-6 space-y-6">
          {/* Background selector */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#D9A441]" />
                <h3 className="text-sm font-semibold text-[#F1F3F6]">
                  Fondo de proyección
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCustomBgUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#18202D] border border-[#293347] text-[#E6EBF2] hover:bg-[#212B3C] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Subir imagen
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {BACKGROUND_PRESETS.map((preset) => {
                const isActive = effectiveStyle.backgroundId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      handleStylePatch(
                        {
                          backgroundId: preset.id,
                          customBackgroundUrl: undefined,
                          scrimOpacity: preset.defaultScrim,
                        },
                        false
                      )
                    }
                    className={`group text-left rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#D9A441] ring-1 ring-[#D9A441]'
                        : 'border-[#242D3E] hover:border-[#3B4861]'
                    }`}
                  >
                    <div
                      className="relative aspect-video w-full bg-[#0A0D12]"
                      style={
                        preset.kind === 'solid' ? { backgroundColor: preset.value } : undefined
                      }
                    >
                      {preset.kind === 'image' && (
                        <img
                          src={preset.value}
                          alt={preset.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="px-2.5 py-2 bg-[#131822] text-xs font-medium text-[#DDE3EC] truncate">
                      {preset.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Typography & layout controls */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#1F2633]">
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#AEB8C9] block">
                Tipografía de proyección
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['sans', 'Moderna'],
                    ['serif', 'Editorial'],
                    ['condensed', 'Condensada'],
                  ] as [ProjectionFontFamily, string][]
                ).map(([font, label]) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => handleStylePatch({ fontFamily: font }, true)}
                    className={`py-2 px-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      effectiveStyle.fontFamily === font
                        ? 'bg-[#D9A441] border-[#D9A441] text-[#111317]'
                        : 'bg-[#141923] border-[#242D3E] text-[#C8D0DC] hover:bg-[#1C2433]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[#AEB8C9] block">
                Alineación del texto
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStylePatch({ textAlign: 'center' }, true)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                    effectiveStyle.textAlign === 'center'
                      ? 'bg-[#1F2736] border-[#D9A441] text-[#F5F7FA]'
                      : 'bg-[#141923] border-[#242D3E] text-[#A8B2C4]'
                  }`}
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                  Centro
                </button>
                <button
                  type="button"
                  onClick={() => handleStylePatch({ textAlign: 'left' }, true)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                    effectiveStyle.textAlign === 'left'
                      ? 'bg-[#1F2736] border-[#D9A441] text-[#F5F7FA]'
                      : 'bg-[#141923] border-[#242D3E] text-[#A8B2C4]'
                  }`}
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                  Izquierda
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleStylePatch(
                      {
                        verticalAlign:
                          effectiveStyle.verticalAlign === 'center' ? 'bottom' : 'center',
                      },
                      true
                    )
                  }
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                    effectiveStyle.verticalAlign === 'bottom'
                      ? 'bg-[#1F2736] border-[#D9A441] text-[#F5F7FA]'
                      : 'bg-[#141923] border-[#242D3E] text-[#A8B2C4]'
                  }`}
                  title="Posicionar texto en tercio inferior"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  Abajo
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#AEB8C9]">Tamaño de letra</span>
                <span className="font-mono tabular-nums text-[#E6EBF2]">
                  {Math.round(effectiveStyle.fontSizeScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={effectiveStyle.fontSizeScale}
                onChange={(e) =>
                  handleStylePatch({ fontSizeScale: Number(e.target.value) }, true)
                }
                className="w-full accent-[#D9A441] cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#AEB8C9]">Oscurecimiento del fondo</span>
                <span className="font-mono tabular-nums text-[#E6EBF2]">
                  {Math.round(effectiveStyle.scrimOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.85}
                step={0.04}
                value={effectiveStyle.scrimOpacity}
                onChange={(e) =>
                  handleStylePatch({ scrimOpacity: Number(e.target.value) }, false)
                }
                className="w-full accent-[#D9A441] cursor-pointer"
              />
            </div>
          </section>

          <section className="flex flex-wrap items-center gap-5 pt-2 border-t border-[#1F2633] text-xs text-[#CBD3DF]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={effectiveStyle.showReference}
                onChange={(e) =>
                  handleStylePatch({ showReference: e.target.checked }, true)
                }
                className="accent-[#D9A441] w-4 h-4 rounded"
              />
              Mostrar título o cita al pie
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={effectiveStyle.textShadow}
                onChange={(e) => handleStylePatch({ textShadow: e.target.checked }, true)}
                className="accent-[#D9A441] w-4 h-4 rounded"
              />
              Sombra de legibilidad
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <span>Color de acordes:</span>
              <input
                type="color"
                value={effectiveStyle.chordColor}
                onChange={(e) => handleStylePatch({ chordColor: e.target.value }, true)}
                className="w-7 h-6 rounded border border-[#2C364A] bg-transparent cursor-pointer"
              />
            </label>
          </section>

          <div className="pt-2">
            <button
              type="button"
              onClick={() =>
                handleStylePatch(
                  {
                    backgroundId: effectiveStyle.backgroundId,
                    customBackgroundUrl: effectiveStyle.customBackgroundUrl,
                    scrimOpacity: effectiveStyle.scrimOpacity,
                  },
                  true
                )
              }
              className="px-4 py-2 text-xs font-medium rounded-md bg-[#1B2331] border border-[#2E3950] text-[#F1F3F6] hover:bg-[#242F42] transition-colors cursor-pointer"
            >
              Usar este fondo como predeterminado para todo el culto
            </button>
          </div>
        </div>
      )}

      {activeTab === 'details' && (
        <div className="flex-1 overflow-y-auto studio-scroll p-6 space-y-5 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs text-[#9BA6B8]">Referencia / Subtítulo</label>
              <input
                type="text"
                value={item.reference}
                onChange={(e) =>
                  onUpdateItem({ ...item, reference: e.target.value, updatedAt: Date.now() })
                }
                placeholder="Ej. Himno 101 · RVR1909"
                className="w-full px-3 py-2 text-sm rounded-md bg-[#131822] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#9BA6B8]">Tono musical</label>
              <input
                type="text"
                value={item.musicalKey}
                onChange={(e) =>
                  onUpdateItem({ ...item, musicalKey: e.target.value, updatedAt: Date.now() })
                }
                placeholder="Ej. G, D, Am..."
                className="w-full px-3 py-2 text-sm font-mono rounded-md bg-[#131822] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#9BA6B8]">Autor</label>
              <input
                type="text"
                value={item.author}
                onChange={(e) =>
                  onUpdateItem({ ...item, author: e.target.value, updatedAt: Date.now() })
                }
                placeholder="Nombre del autor o libro bíblico"
                className="w-full px-3 py-2 text-sm rounded-md bg-[#131822] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#9BA6B8]">Derechos / Versión</label>
              <input
                type="text"
                value={item.copyright}
                onChange={(e) =>
                  onUpdateItem({ ...item, copyright: e.target.value, updatedAt: Date.now() })
                }
                placeholder="Ej. Dominio público"
                className="w-full px-3 py-2 text-sm rounded-md bg-[#131822] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
              />
            </div>
          </div>

          <div className="pt-5 border-t border-[#1F2633] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onDuplicateItem(item)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#18202D] border border-[#2A3447] text-[#E6EBF2] hover:bg-[#212B3C] transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Duplicar elemento
            </button>
            <button
              type="button"
              onClick={() => onDeleteItem(item.id)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#2A191D] border border-[#5B2A32] text-[#F49A9E] hover:bg-[#3A2126] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Eliminar de la biblioteca
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
