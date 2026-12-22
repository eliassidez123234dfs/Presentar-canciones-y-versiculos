import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  ArrowDownToLine,
  ArrowUpToLine,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  LiveProjectionPayload,
  ProjectionFontFamily,
  ProjectionStyle,
  VerticalAlign,
} from '../types/worship';
import { BACKGROUND_PRESETS, DEFAULT_PROJECTION_STYLE } from '../data/seedLibrary';
import { parseChordsFromLine } from '../utils/textAdapter';
import { SlideCanvas } from './SlideCanvas';

interface TypographyPanelProps {
  style: ProjectionStyle;
  logoText: string;
  onUpdateStyle: (patch: Partial<ProjectionStyle>) => void;
  onApplyToAllItems: () => void;
  onNotify: (msg: string) => void;
}

const FONT_OPTIONS: {
  id: ProjectionFontFamily;
  label: string;
  sample: string;
  cssFamily: string;
}[] = [
  {
    id: 'sans',
    label: 'Plus Jakarta Sans',
    sample: 'Moderna y clara',
    cssFamily: 'var(--font-display)',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    sample: 'Geométrica fuerte',
    cssFamily: 'var(--font-montserrat-proj)',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    sample: 'Limpia y suave',
    cssFamily: 'var(--font-body)',
  },
  {
    id: 'serif',
    label: 'Lora',
    sample: 'Bíblica clásica',
    cssFamily: 'var(--font-serif-proj)',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    sample: 'Editorial solemne',
    cssFamily: 'var(--font-playfair-proj)',
  },
  {
    id: 'condensed',
    label: 'Oswald',
    sample: 'Condensada alta',
    cssFamily: 'var(--font-condensed-proj)',
  },
];

const SAMPLE_PRESETS = [
  {
    id: 'verse',
    label: 'Versículo largo',
    title: 'Salmos 23:1-2',
    lines: [
      'Jehová es mi pastor; nada me faltará.',
      'En lugares de delicados pastos me hará descansar;',
      'junto a aguas de reposo me pastoreará.',
    ],
  },
  {
    id: 'song',
    label: 'Canción con acordes',
    title: 'Sublime Gracia',
    lines: [
      '[G]Sublime gracia [C]del Se[G]ñor',
      'Que a un infeliz sal[D]vó',
    ],
  },
];

export const TypographyPanel: React.FC<TypographyPanelProps> = ({
  style,
  logoText,
  onUpdateStyle,
  onApplyToAllItems,
  onNotify,
}) => {
  const [sampleKind, setSampleKind] = useState<'verse' | 'song'>('verse');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSample =
    SAMPLE_PRESETS.find((s) => s.id === sampleKind) ?? SAMPLE_PRESETS[0];

  const activePreset =
    BACKGROUND_PRESETS.find((b) => b.id === style.backgroundId) ?? BACKGROUND_PRESETS[0];

  const bgUrl =
    style.backgroundId === 'custom' && style.customBackgroundUrl
      ? style.customBackgroundUrl
      : activePreset.value;
  const bgKind = style.backgroundId === 'custom' ? 'image' : activePreset.kind;

  const previewPayload: LiveProjectionPayload = {
    slide: {
      id: 'typo-preview',
      label: 'V1',
      lines: activeSample.lines.map((line) => parseChordsFromLine(line)),
    },
    itemTitle: activeSample.title,
    itemReference: `${activeSample.title} · RVR1960`,
    itemKind: sampleKind === 'verse' ? 'verse' : 'song',
    style,
    backgroundUrl: bgUrl,
    backgroundKind: bgKind,
    blackout: false,
    clearText: false,
    showLogo: false,
    logoText,
    slideIndex: 0,
    totalSlides: 1,
    updatedAt: Date.now(),
  };

  const currentScale = style.fontSizeScale || 1;
  const sizePxDisplay = Math.round(currentScale * 56);
  const currentWidthPct =
    typeof style.textAreaWidthPct === 'number'
      ? Math.max(35, Math.min(96, Math.round(style.textAreaWidthPct)))
      : 86;
  const isLocked = style.lockSizeAndWidth !== false;

  const updateFontScale = (nextScaleRaw: number) => {
    const nextScale = Number(Math.max(0.55, Math.min(2.0, nextScaleRaw)).toFixed(2));
    if (isLocked) {
      const ratio = nextScale / Math.max(0.2, currentScale);
      const nextWidth = Math.round(Math.max(35, Math.min(96, currentWidthPct * ratio)));
      onUpdateStyle({ fontSizeScale: nextScale, textAreaWidthPct: nextWidth });
    } else {
      onUpdateStyle({ fontSizeScale: nextScale });
    }
  };

  const updateAreaWidth = (nextWidthRaw: number) => {
    const nextWidth = Math.round(Math.max(35, Math.min(96, nextWidthRaw)));
    if (isLocked) {
      const ratio = nextWidth / Math.max(20, currentWidthPct);
      const nextScale = Number(Math.max(0.55, Math.min(2.0, currentScale * ratio)).toFixed(2));
      onUpdateStyle({ textAreaWidthPct: nextWidth, fontSizeScale: nextScale });
    } else {
      onUpdateStyle({ textAreaWidthPct: nextWidth });
    }
  };

  const adjustScale = (delta: number) => {
    updateFontScale(currentScale + delta);
  };

  const handleUploadBackground = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateStyle({
          backgroundId: 'custom',
          customBackgroundUrl: reader.result,
          scrimOpacity: 0.42,
        });
        onNotify('Fondo personalizado aplicado');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <main className="flex flex-col h-full min-h-0 bg-[#0D1016] overflow-y-auto studio-scroll">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadBackground}
        className="hidden"
      />

      <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold font-display text-[#F5F7FA]">
              Tipografía y ajuste adaptativo
            </h2>
            <p className="text-xs text-[#8D98AA] mt-0.5">
              Personaliza fuente, tamaño y color. Si un versículo es muy largo, el texto se adapta a la pantalla o pasa a la siguiente diapositiva.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onUpdateStyle(DEFAULT_PROJECTION_STYLE);
                onNotify('Estilos restablecidos');
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#18202D] border border-[#293347] text-[#CBD3DF] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restablecer
            </button>
            <button
              type="button"
              onClick={onApplyToAllItems}
              className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] cursor-pointer whitespace-nowrap"
            >
              Aplicar a todo el culto
            </button>
          </div>
        </div>

        {/* Live 16:9 Interactive Typography Preview (Canva-style drag handles) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#AEB8C9]">
                Vista previa interactiva (arrastra lados o esquinas)
              </span>
              <button
                type="button"
                onClick={() => onUpdateStyle({ lockSizeAndWidth: !isLocked })}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                  isLocked
                    ? 'bg-[#2C2515] border-[#D9A441] text-[#F5C463]'
                    : 'bg-[#162133] border-[#60A5FA]/70 text-[#93C5FD]'
                }`}
                title={
                  isLocked
                    ? 'Bloqueado: letra y ancho cambian juntos. Clic para desbloquear.'
                    : 'Desbloqueado: letra y ancho independientes. Clic para bloquear.'
                }
              >
                {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                {isLocked ? 'Bloqueado (juntos)' : 'Desbloqueado (libre)'}
              </button>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-[#0A0D12] rounded-md border border-[#1F2633]">
              {SAMPLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSampleKind(preset.id as 'verse' | 'song')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    sampleKind === preset.id
                      ? 'bg-[#1D2432] text-[#F5F7FA]'
                      : 'text-[#8B96A8] hover:text-[#DCE2EC]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full aspect-video max-h-[320px] rounded-xl overflow-hidden border border-[#262F40] bg-black mx-auto">
            <SlideCanvas
              payload={previewPayload}
              showBoundsGuide
              interactiveResize
              onResizeStyle={onUpdateStyle}
            />
          </div>
        </div>

        {/* Adaptive Screen-Fit & Overflow Rules */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-[#121721] border border-[#222B3B]">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={style.autoFit !== false}
              onChange={(e) => onUpdateStyle({ autoFit: e.target.checked })}
              className="mt-0.5 accent-[#D9A441] w-4 h-4 rounded shrink-0"
            />
            <div>
              <p className="text-xs font-semibold text-[#F4F6F9]">
                Auto-ajustar tamaño si no cabe en pantalla
              </p>
              <p className="text-[11px] text-[#8D98AA] leading-relaxed mt-0.5">
                Reduce suavemente el tamaño solo cuando el texto supera el ancho o alto del video beam para evitar cortes.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={style.autoOverflowSplit !== false}
              onChange={(e) => onUpdateStyle({ autoOverflowSplit: e.target.checked })}
              className="mt-0.5 accent-[#D9A441] w-4 h-4 rounded shrink-0"
            />
            <div>
              <p className="text-xs font-semibold text-[#F4F6F9]">
                Dividir texto bíblico largo en otra diapositiva
              </p>
              <p className="text-[11px] text-[#8D98AA] leading-relaxed mt-0.5">
                Cuando un versículo excede los renglones deseados, el resto pasa automáticamente a la siguiente diapositiva de abajo.
              </p>
            </div>
          </label>
        </section>

        {/* Font Families Grid */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold text-[#CBD3DF]">Tipo de letra</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {FONT_OPTIONS.map((font) => {
              const active = style.fontFamily === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => onUpdateStyle({ fontFamily: font.id })}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D2432] border-[#D9A441] ring-1 ring-[#D9A441]/60'
                      : 'bg-[#121721] border-[#222B3B] hover:border-[#37435A]'
                  }`}
                >
                  <div
                    className="text-base font-semibold text-[#F5F7FA] truncate"
                    style={{ fontFamily: font.cssFamily }}
                  >
                    {font.label}
                  </div>
                  <div className="text-[11px] text-[#8D98AA] mt-0.5 truncate">
                    {font.sample}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Size, Weight, Line Height, Letter Spacing */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-[#1F2633]">
          {/* Free Font Size Control */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#CBD3DF]">Tamaño de letra</span>
              <span className="font-mono tabular-nums text-[#F5C463]">
                {sizePxDisplay} px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustScale(-0.08)}
                className="p-2 rounded-md bg-[#161C27] border border-[#263144] text-[#CBD3DF] hover:text-white cursor-pointer"
                aria-label="Reducir tamaño"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={0.55}
                max={2.0}
                step={0.05}
                value={currentScale}
                onChange={(e) => updateFontScale(Number(e.target.value))}
                className="flex-1 accent-[#D9A441] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => adjustScale(0.08)}
                className="p-2 rounded-md bg-[#161C27] border border-[#263144] text-[#CBD3DF] hover:text-white cursor-pointer"
                aria-label="Aumentar tamaño"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Manual Width Control + Lock/Unlock */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#CBD3DF]">Ancho del cuadro</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateStyle({ lockSizeAndWidth: !isLocked })}
                  className={`p-1 rounded border transition-colors cursor-pointer ${
                    isLocked
                      ? 'bg-[#2C2515] border-[#D9A441] text-[#F5C463]'
                      : 'bg-[#162133] border-[#60A5FA]/70 text-[#93C5FD]'
                  }`}
                  title={
                    isLocked
                      ? 'Proporción bloqueada (letra y ancho juntos)'
                      : 'Proporción desbloqueada (ajuste independiente)'
                  }
                  aria-label="Bloquear o desbloquear proporción entre letra y ancho"
                >
                  {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                </button>
                <span className="font-mono tabular-nums text-[#F5C463]">
                  {currentWidthPct}%
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateAreaWidth(currentWidthPct - 4)}
                className="p-2 rounded-md bg-[#161C27] border border-[#263144] text-[#CBD3DF] hover:text-white cursor-pointer"
                aria-label="Reducir ancho"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={35}
                max={96}
                step={1}
                value={currentWidthPct}
                onChange={(e) => updateAreaWidth(Number(e.target.value))}
                className="flex-1 accent-[#D9A441] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => updateAreaWidth(currentWidthPct + 4)}
                className="p-2 rounded-md bg-[#161C27] border border-[#263144] text-[#CBD3DF] hover:text-white cursor-pointer"
                aria-label="Aumentar ancho"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Font Weight */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[#CBD3DF] block">
              Grosor de la letra
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  [400, 'Normal'],
                  [600, 'SemiNegrita'],
                  [700, 'Negrita'],
                ] as [400 | 600 | 700, string][]
              ).map(([weight, label]) => (
                <button
                  key={weight}
                  type="button"
                  onClick={() => onUpdateStyle({ fontWeight: weight })}
                  className={`py-2 px-2 text-xs rounded-md border transition-colors cursor-pointer ${
                    (style.fontWeight ?? 700) === weight
                      ? 'bg-[#D9A441] border-[#D9A441] text-[#111317] font-semibold'
                      : 'bg-[#141923] border-[#242D3E] text-[#CBD3DF]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Line height */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD3DF]">Interlineado</span>
              <span className="font-mono tabular-nums text-[#E6EBF2]">
                {(style.lineHeight ?? 1.28).toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={1.05}
              max={1.75}
              step={0.03}
              value={style.lineHeight ?? 1.28}
              onChange={(e) => onUpdateStyle({ lineHeight: Number(e.target.value) })}
              className="w-full accent-[#D9A441] cursor-pointer"
            />
          </div>

          {/* Letter spacing */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD3DF]">Espaciado entre letras</span>
              <span className="font-mono tabular-nums text-[#E6EBF2]">
                {(style.letterSpacing ?? 0).toFixed(2)} em
              </span>
            </div>
            <input
              type="range"
              min={-0.02}
              max={0.14}
              step={0.01}
              value={style.letterSpacing ?? 0}
              onChange={(e) => onUpdateStyle({ letterSpacing: Number(e.target.value) })}
              className="w-full accent-[#D9A441] cursor-pointer"
            />
          </div>
        </section>

        {/* Alignment & Vertical Placement */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-[#1F2633]">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[#CBD3DF] block">
              Alineación horizontal
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onUpdateStyle({ textAlign: 'center' })}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                  style.textAlign === 'center'
                    ? 'bg-[#1F2736] border-[#D9A441] text-[#F5F7FA]'
                    : 'bg-[#141923] border-[#242D3E] text-[#A8B2C4]'
                }`}
              >
                <AlignCenter className="w-3.5 h-3.5" />
                Centro
              </button>
              <button
                type="button"
                onClick={() => onUpdateStyle({ textAlign: 'left' })}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                  style.textAlign === 'left'
                    ? 'bg-[#1F2736] border-[#D9A441] text-[#F5F7FA]'
                    : 'bg-[#141923] border-[#242D3E] text-[#A8B2C4]'
                }`}
              >
                <AlignLeft className="w-3.5 h-3.5" />
                Izquierda
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#CBD3DF] block">
              Posición en pantalla
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['top', 'Arriba', ArrowUpToLine],
                  ['center', 'Centro', AlignCenter],
                  ['bottom', 'Inferior', ArrowDownToLine],
                ] as [VerticalAlign, string, React.FC<{ className?: string }>][]
              ).map(([pos, label, Icon]) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => onUpdateStyle({ verticalAlign: pos })}
                  className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md border cursor-pointer ${
                    style.verticalAlign === pos
                      ? 'bg-[#1F2736] border-[#D9A441] text-[#F5F7FA]'
                      : 'bg-[#141923] border-[#242D3E] text-[#A8B2C4]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Colors, Shadow & Chords */}
        <section className="flex flex-wrap items-center gap-5 pt-3 border-t border-[#1F2633] text-xs text-[#CBD3DF]">
          <label className="flex items-center gap-2 cursor-pointer">
            <span>Color de texto</span>
            <input
              type="color"
              value={style.textColor || '#FBFBFD'}
              onChange={(e) => onUpdateStyle({ textColor: e.target.value })}
              className="w-8 h-7 rounded border border-[#2C364A] bg-transparent cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <span>Color de acordes</span>
            <input
              type="color"
              value={style.chordColor || '#F5C463'}
              onChange={(e) => onUpdateStyle({ chordColor: e.target.value })}
              className="w-8 h-7 rounded border border-[#2C364A] bg-transparent cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={style.showChords}
              onChange={(e) => onUpdateStyle({ showChords: e.target.checked })}
              className="accent-[#D9A441] w-4 h-4 rounded"
            />
            Mostrar acordes (#b)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={style.showReference}
              onChange={(e) => onUpdateStyle({ showReference: e.target.checked })}
              className="accent-[#D9A441] w-4 h-4 rounded"
            />
            Mostrar cita o título al pie
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={style.textShadow}
              onChange={(e) => onUpdateStyle({ textShadow: e.target.checked })}
              className="accent-[#D9A441] w-4 h-4 rounded"
            />
            Sombra de contraste
          </label>
        </section>

        {/* Background presets */}
        <section className="space-y-3 pt-3 border-t border-[#1F2633]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#CBD3DF]">
              Fondo predeterminado
            </h3>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#18202D] border border-[#293347] text-[#E6EBF2] hover:bg-[#222C3E] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Subir fondo propio
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {BACKGROUND_PRESETS.map((preset) => {
              const active = style.backgroundId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onUpdateStyle({
                      backgroundId: preset.id,
                      customBackgroundUrl: undefined,
                      scrimOpacity: preset.defaultScrim,
                    })
                  }
                  className={`rounded-lg overflow-hidden border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#D9A441] ring-1 ring-[#D9A441]'
                      : 'border-[#232C3D] hover:border-[#39455E]'
                  }`}
                >
                  <div
                    className="aspect-video w-full bg-[#0A0D12]"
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
                  <div className="px-2 py-1.5 bg-[#121721] text-[10px] font-medium text-[#CBD3DF] truncate">
                    {preset.name}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
};
