import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Combine,
  EyeOff,
  Maximize2,
  Pause,
  Play,
  Scissors,
  Sparkles,
  Square,
  Type,
} from 'lucide-react';
import { LiveProjectionPayload, Slide } from '../types/worship';
import { SlideCanvas } from './SlideCanvas';

interface SlideListPanelProps {
  slides: Slide[];
  activeSlideIndex: number;
  isCurrentItemLive: boolean;
  livePayload: LiveProjectionPayload;
  frozen: boolean;
  onSelectSlide: (index: number) => void;
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onToggleBlackout: () => void;
  onToggleClearText: () => void;
  onToggleFreeze: () => void;
  onToggleLogo: () => void;
  onSplitSlideAtLine: (slideId: string, lineIndex: number) => void;
  onMergeSlideWithNext: (slideId: string) => void;
  onOpenInAppFullscreen: () => void;
}

export const SlideListPanel: React.FC<SlideListPanelProps> = ({
  slides,
  activeSlideIndex,
  isCurrentItemLive,
  livePayload,
  frozen,
  onSelectSlide,
  onPrevSlide,
  onNextSlide,
  onToggleBlackout,
  onToggleClearText,
  onToggleFreeze,
  onToggleLogo,
  onSplitSlideAtLine,
  onMergeSlideWithNext,
  onOpenInAppFullscreen,
}) => {
  return (
    <aside className="flex flex-col h-full min-h-0 bg-[#10141B] border-l border-[#1F2633]">
      {/* Slides header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#1F2633]">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-[13px] font-semibold text-[#F1F3F6] truncate">
            Diapositivas
          </h2>
          <span className="text-xs text-[#7E899B] tabular-nums shrink-0">
            {slides.length}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onPrevSlide}
            disabled={slides.length === 0 || activeSlideIndex <= 0}
            className="p-1.5 rounded-md bg-[#161B25] hover:bg-[#222A39] text-[#CBD3DF] disabled:opacity-35 transition-colors cursor-pointer"
            title="Diapositiva anterior (←)"
            aria-label="Diapositiva anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNextSlide}
            disabled={slides.length === 0 || activeSlideIndex >= slides.length - 1}
            className="p-1.5 rounded-md bg-[#161B25] hover:bg-[#222A39] text-[#CBD3DF] disabled:opacity-35 transition-colors cursor-pointer"
            title="Siguiente diapositiva (→ o Espacio)"
            aria-label="Siguiente diapositiva"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable slide deck */}
      <div className="flex-1 overflow-y-auto studio-scroll px-3 py-3 space-y-2 min-h-0">
        {slides.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-5">
            <p className="text-xs text-[#8D98AA] leading-relaxed">
              Escribe o pega la letra o versículo en el panel central para generar las diapositivas automáticamente.
            </p>
          </div>
        ) : (
          slides.map((slide, idx) => {
            const isSelected = isCurrentItemLive && idx === activeSlideIndex;
            const canSplit = slide.lines.length >= 2;
            const midLine = Math.floor(slide.lines.length / 2);
            const canMerge = idx < slides.length - 1;

            return (
              <div
                key={slide.id}
                onClick={() => onSelectSlide(idx)}
                className={`group rounded-lg p-3 transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[#1D2432] border-[#D9A441] text-[#FFFFFF]'
                    : 'bg-[#141923] border-[#212836] text-[#D7DDE7] hover:bg-[#19202D] hover:border-[#2E384B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                    <span className={isSelected ? 'text-[#E8B85B] font-semibold' : 'text-[#8C97AA]'}>
                      {slide.label}
                    </span>
                    <span aria-hidden="true" className="text-[#4B5568]">·</span>
                    <span className="text-[#7E899B] font-sans">
                      {slide.lines.length} {slide.lines.length === 1 ? 'renglón' : 'renglones'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    {canSplit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSplitSlideAtLine(slide.id, midLine);
                        }}
                        className="p-1 rounded hover:bg-[#2A3346] text-[#9AA6BA] hover:text-[#F4F6F9] cursor-pointer"
                        title="Dividir esta diapositiva en dos"
                        aria-label="Dividir diapositiva"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canMerge && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMergeSlideWithNext(slide.id);
                        }}
                        className="p-1 rounded hover:bg-[#2A3346] text-[#9AA6BA] hover:text-[#F4F6F9] cursor-pointer"
                        title="Unir con la diapositiva siguiente"
                        aria-label="Unir con la siguiente"
                      >
                        <Combine className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-0.5 text-[13px] leading-snug">
                  {slide.lines.map((line, lIdx) => (
                    <p key={lIdx} className="break-words">
                      {line.plain}
                    </p>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Live 16:9 Projection Preview */}
      <div className="border-t border-[#1F2633] bg-[#0D1016] p-3 shrink-0 space-y-2.5">
        <div className="flex items-center justify-between text-[12px]">
          <div className="flex items-center gap-2 text-[#CBD3DF]">
            <span className="font-semibold text-[#F1F3F6]">Vista previa en vivo</span>
            {frozen && (
              <span className="text-[#E6A94C] text-[11px] font-medium">· Congelada</span>
            )}
            {livePayload.blackout && (
              <span className="text-[#E57373] text-[11px] font-medium">· Negra</span>
            )}
            {livePayload.clearText && !livePayload.blackout && (
              <span className="text-[#94A3B8] text-[11px] font-medium">· Sin texto</span>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenInAppFullscreen}
            className="flex items-center gap-1 text-[11px] text-[#94A0B4] hover:text-[#F1F3F6] transition-colors cursor-pointer"
            title="Expandir proyección en esta pantalla"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Expandir
          </button>
        </div>

        {/* 16:9 Live Preview Monitor */}
        <div
          onClick={onOpenInAppFullscreen}
          className="relative w-full aspect-video rounded-md overflow-hidden border border-[#262F40] bg-black cursor-pointer"
          title="Haz clic para ver en pantalla completa"
        >
          <SlideCanvas payload={livePayload} compact />
        </div>

        {/* Quick Live Output Controls */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={onToggleClearText}
            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              livePayload.clearText
                ? 'bg-[#D9A441] border-[#D9A441] text-[#101318]'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Ocultar solo el texto (C)"
          >
            <Type className="w-3.5 h-3.5" />
            <span className="whitespace-nowrap">Solo fondo</span>
          </button>

          <button
            type="button"
            onClick={onToggleBlackout}
            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              livePayload.blackout
                ? 'bg-[#C94A4A] border-[#C94A4A] text-white'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Pantalla negra en el video beam (B)"
          >
            {livePayload.blackout ? (
              <Square className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span className="whitespace-nowrap">Negro</span>
          </button>

          <button
            type="button"
            onClick={onToggleFreeze}
            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              frozen
                ? 'bg-[#2C5282] border-[#4270A8] text-white'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Congelar el video beam mientras editas (F)"
          >
            {frozen ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="whitespace-nowrap">{frozen ? 'Reanudar' : 'Congelar'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLogo}
            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              livePayload.showLogo
                ? 'bg-[#D9A441] border-[#D9A441] text-[#101318]'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Mostrar portada/logo en pantalla"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="whitespace-nowrap">Portada</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
