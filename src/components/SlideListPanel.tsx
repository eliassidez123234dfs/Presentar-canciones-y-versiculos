import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Combine,
  EyeOff,
  Maximize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Scissors,
  Sparkles,
  Square,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LiveProjectionPayload, PresentationSlide, Slide } from '../types/worship';
import { SlideCanvas } from './SlideCanvas';
import { ResizeHandle } from './ResizeHandle';

interface SlideListPanelProps {
  slides: Slide[];
  mediaSlides?: PresentationSlide[];
  mediaDeckName?: string;
  activeSlideIndex: number;
  isCurrentItemLive: boolean;
  livePayload: LiveProjectionPayload;
  frozen: boolean;
  previewHeightPx: number;
  onResizePreviewHeight: (deltaPx: number) => void;
  onResetPreviewHeight: () => void;
  onSelectSlide: (index: number) => void;
  onSelectMediaSlide?: (index: number) => void;
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onToggleBlackout: () => void;
  onToggleClearText: () => void;
  onToggleFreeze: () => void;
  onToggleLogo: () => void;
  onSplitSlideAtLine: (slideId: string, lineIndex: number) => void;
  onMergeSlideWithNext: (slideId: string) => void;
  onOpenInAppFullscreen: () => void;
  onToggleVideoPlay: () => void;
  onToggleVideoMute: () => void;
  onToggleVideoLoop: () => void;
  onRestartVideo: () => void;
}

export const SlideListPanel: React.FC<SlideListPanelProps> = ({
  slides,
  mediaSlides,
  mediaDeckName,
  activeSlideIndex,
  isCurrentItemLive,
  livePayload,
  frozen,
  previewHeightPx,
  onResizePreviewHeight,
  onResetPreviewHeight,
  onSelectSlide,
  onSelectMediaSlide,
  onPrevSlide,
  onNextSlide,
  onToggleBlackout,
  onToggleClearText,
  onToggleFreeze,
  onToggleLogo,
  onSplitSlideAtLine,
  onMergeSlideWithNext,
  onOpenInAppFullscreen,
  onToggleVideoPlay,
  onToggleVideoMute,
  onToggleVideoLoop,
  onRestartVideo,
}) => {
  const showingMediaDeck = Boolean(mediaSlides && mediaSlides.length > 0 && onSelectMediaSlide);
  const deckCount = showingMediaDeck ? mediaSlides!.length : slides.length;

  return (
    <aside className="flex flex-col h-full min-h-0 bg-[#10141B]">
      {/* Slides header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#1F2633]">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-[13px] font-semibold text-[#F1F3F6] truncate">
            {showingMediaDeck && mediaDeckName ? mediaDeckName : 'Diapositivas'}
          </h2>
          <span className="text-xs text-[#7E899B] tabular-nums shrink-0">
            {deckCount}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onPrevSlide}
            disabled={deckCount === 0 || activeSlideIndex <= 0}
            className="p-1.5 rounded-md bg-[#161B25] hover:bg-[#222A39] text-[#CBD3DF] disabled:opacity-35 transition-colors cursor-pointer"
            title="Diapositiva anterior (←)"
            aria-label="Diapositiva anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNextSlide}
            disabled={deckCount === 0 || activeSlideIndex >= deckCount - 1}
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
        {showingMediaDeck ? (
          mediaSlides!.map((mSlide, idx) => {
            const isSelected = idx === activeSlideIndex;
            return (
              <button
                key={mSlide.id}
                type="button"
                onClick={() => onSelectMediaSlide?.(idx)}
                className={`w-full text-left rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#D9A441] ring-1 ring-[#D9A441]/70 bg-[#1D2432]'
                    : 'border-[#212836] bg-[#141923] hover:border-[#344056]'
                }`}
              >
                <div className="aspect-video w-full bg-black overflow-hidden">
                  <img
                    src={mSlide.imageUrl}
                    alt={mSlide.label}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                  <span className={isSelected ? 'text-[#F5C463] font-semibold' : 'text-[#CBD3DF]'}>
                    {mSlide.label}
                  </span>
                  {isSelected && <span className="text-[#E8B85B]">En vivo</span>}
                </div>
              </button>
            );
          })
        ) : slides.length === 0 ? (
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

      {/* Resizable horizontal split between Diapositivas & Vista previa en vivo */}
      <ResizeHandle
        orientation="horizontal"
        onDelta={onResizePreviewHeight}
        onReset={onResetPreviewHeight}
        title="Arrastra para ampliar o reducir la vista previa (doble clic restablece)"
      />

      {/* Live 16:9 Projection Preview */}
      <div className="bg-[#0D1016] p-3 shrink-0 flex flex-col gap-2.5">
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

        {/* 16:9 Live Preview Monitor (resizable height) */}
        <div
          onClick={onOpenInAppFullscreen}
          className="relative w-full rounded-md overflow-hidden border border-[#262F40] bg-black cursor-pointer flex items-center justify-center"
          style={{ height: `${previewHeightPx}px` }}
          title="Haz clic para ver en pantalla completa"
        >
          <div className="w-full h-full aspect-video max-w-full max-h-full">
            <SlideCanvas payload={livePayload} compact />
          </div>
        </div>

        {/* Live Video Beam playback controls when a video is active */}
        {livePayload.mediaVideoUrl && (
          <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md bg-[#141A24] border border-[#263042]">
            <span className="text-[11px] font-medium text-[#E8B85B] truncate">
              Video en vivo
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleVideoPlay}
                className="p-1.5 rounded bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] cursor-pointer"
                title={livePayload.videoPlaying ? 'Pausar video' : 'Reproducir video'}
                aria-label={livePayload.videoPlaying ? 'Pausar video' : 'Reproducir video'}
              >
                {livePayload.videoPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onRestartVideo}
                className="p-1.5 rounded bg-[#1E2635] text-[#CBD3DF] hover:text-white cursor-pointer"
                title="Reiniciar desde el inicio"
                aria-label="Reiniciar video"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleVideoMute}
                className={`p-1.5 rounded cursor-pointer ${
                  livePayload.videoMuted
                    ? 'bg-[#3B2326] text-[#F28B8F]'
                    : 'bg-[#1E2635] text-[#CBD3DF] hover:text-white'
                }`}
                title={livePayload.videoMuted ? 'Activar audio' : 'Silenciar audio'}
                aria-label={livePayload.videoMuted ? 'Activar audio' : 'Silenciar audio'}
              >
                {livePayload.videoMuted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleVideoLoop}
                className={`p-1.5 rounded cursor-pointer ${
                  livePayload.videoLoop
                    ? 'bg-[#2C5282] text-white'
                    : 'bg-[#1E2635] text-[#CBD3DF] hover:text-white'
                }`}
                title="Repetir video en bucle"
                aria-label="Repetir video en bucle"
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Quick Live Output Controls */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={onToggleClearText}
            className={`flex flex-col items-center justify-center gap-1 min-h-[46px] py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              livePayload.clearText
                ? 'bg-[#D9A441] border-[#D9A441] text-[#101318]'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Ocultar solo el texto (C)"
          >
            <Type className="w-4 h-4" />
            <span className="whitespace-nowrap">Solo fondo</span>
          </button>

          <button
            type="button"
            onClick={onToggleBlackout}
            className={`flex flex-col items-center justify-center gap-1 min-h-[46px] py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              livePayload.blackout
                ? 'bg-[#C94A4A] border-[#C94A4A] text-white'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Pantalla negra en el video beam (B)"
          >
            {livePayload.blackout ? (
              <Square className="w-4 h-4" />
            ) : (
              <EyeOff className="w-4 h-4" />
            )}
            <span className="whitespace-nowrap">Negro</span>
          </button>

          <button
            type="button"
            onClick={onToggleFreeze}
            className={`flex flex-col items-center justify-center gap-1 min-h-[46px] py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              frozen
                ? 'bg-[#2C5282] border-[#4270A8] text-white'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Congelar el video beam mientras editas (F)"
          >
            {frozen ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            <span className="whitespace-nowrap">{frozen ? 'Reanudar' : 'Congelar'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLogo}
            className={`flex flex-col items-center justify-center gap-1 min-h-[46px] py-2 px-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              livePayload.showLogo
                ? 'bg-[#D9A441] border-[#D9A441] text-[#101318]'
                : 'bg-[#151A24] border-[#232B3A] text-[#C2CBD9] hover:bg-[#1C2330]'
            }`}
            title="Mostrar portada/logo en pantalla"
          >
            <Sparkles className="w-4 h-4" />
            <span className="whitespace-nowrap">Portada</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
