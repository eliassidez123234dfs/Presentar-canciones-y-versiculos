import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LiveProjectionPayload, SlideLine } from '../types/worship';

interface SlideCanvasProps {
  payload: LiveProjectionPayload;
  compact?: boolean;
  showBoundsGuide?: boolean;
  interactiveResize?: boolean;
  onResizeStyle?: (patch: Partial<LiveProjectionPayload['style']>) => void;
  className?: string;
}

function getFontFamilyCss(family: LiveProjectionPayload['style']['fontFamily']): string {
  switch (family) {
    case 'serif':
      return 'var(--font-serif-proj)';
    case 'playfair':
      return 'var(--font-playfair-proj)';
    case 'montserrat':
      return 'var(--font-montserrat-proj)';
    case 'dm-sans':
      return 'var(--font-body)';
    case 'condensed':
      return 'var(--font-condensed-proj)';
    default:
      return 'var(--font-display)';
  }
}

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  payload,
  compact = false,
  showBoundsGuide = false,
  interactiveResize = false,
  onResizeStyle,
  className = '',
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  const [autoFitScale, setAutoFitScale] = useState(1);
  const [isDraggingHandle, setIsDraggingHandle] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dragStateRef = useRef<{
    kind: 'left' | 'right' | 'corner';
    sideSign: number;
    startX: number;
    startY: number;
    startWidthPct: number;
    startScale: number;
    ratio: number;
    stageWidth: number;
    stageHeight: number;
  } | null>(null);

  const {
    slide,
    mediaImageUrl,
    mediaVideoUrl,
    videoPlaying,
    videoMuted,
    videoLoop,
    videoSeekTime,
    videoSeekNonce,
    itemTitle,
    itemReference,
    style,
    backgroundUrl,
    backgroundKind,
    blackout,
    clearText,
    showLogo,
    logoText,
  } = payload;

  const isVideoSlide = Boolean(mediaVideoUrl) && !showLogo;
  const isMediaSlide = Boolean(mediaImageUrl) && !showLogo && !isVideoSlide;
  const isImage =
    !isMediaSlide &&
    !isVideoSlide &&
    backgroundKind === 'image' &&
    Boolean(backgroundUrl) &&
    !imageFailed;
  const lineCount = slide?.lines.length ?? 0;

  // Reset fallback flag when background URL changes
  useEffect(() => {
    setImageFailed(false);
  }, [backgroundUrl]);

  // Sync HTML5 video playback state for live Video Beam / preview
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideoSlide) return;

    video.muted = compact ? true : Boolean(videoMuted);
    video.loop = Boolean(videoLoop);

    const shouldPlay = Boolean(videoPlaying) && !blackout && !clearText && !showLogo;
    if (shouldPlay) {
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Autoplay might be blocked before user interaction on external tab
        });
      }
    } else {
      video.pause();
    }
  }, [isVideoSlide, mediaVideoUrl, videoPlaying, videoMuted, videoLoop, blackout, clearText, showLogo, compact]);

  // Sync manual seek / restart events
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideoSlide || videoSeekNonce === undefined) return;
    const targetTime = Math.max(0, videoSeekTime ?? 0);
    if (Math.abs(video.currentTime - targetTime) > 0.25) {
      try {
        video.currentTime = targetTime;
      } catch {
        // Ignore seek before metadata loads
      }
    }
  }, [videoSeekNonce, videoSeekTime, isVideoSlide]);

  const baseScale = style.fontSizeScale || 1;
  const lineAdjustment = lineCount >= 4 ? 0.8 : lineCount === 3 ? 0.92 : 1.06;
  const effectiveScale = baseScale * lineAdjustment * (style.autoFit !== false ? autoFitScale : 1);

  // Manual Canva-style text box width (35%..96%), or fallback coupled to fontSizeScale
  const clampedScale = Math.max(0.55, Math.min(2.0, baseScale));
  const areaWidthPct =
    typeof style.textAreaWidthPct === 'number'
      ? Math.max(35, Math.min(96, style.textAreaWidthPct))
      : Math.round(Math.max(66, Math.min(95, 86 + (clampedScale - 1) * 14)));
  const isLocked = style.lockSizeAndWidth !== false;
  const padXPct = style.textAlign === 'left' ? 4 : Math.max(2, (100 - areaWidthPct) / 2);
  const padYPct = Math.max(2.8, Math.min(10, 6 - (clampedScale - 1) * 3.2));

  const fontSizeCss = compact
    ? `${Math.max(0.42, 0.76 * effectiveScale).toFixed(3)}rem`
    : `clamp(${Math.max(0.9, 1.6 * effectiveScale).toFixed(2)}rem, ${(4.35 * effectiveScale).toFixed(2)}vw, ${(5.4 * effectiveScale).toFixed(2)}rem)`;

  const chordFontSizeCss = compact
    ? `${Math.max(0.32, 0.52 * effectiveScale).toFixed(3)}rem`
    : `clamp(${Math.max(0.55, 0.95 * effectiveScale).toFixed(2)}rem, ${(2.1 * effectiveScale).toFixed(2)}vw, ${(2.5 * effectiveScale).toFixed(2)}rem)`;

  const lineHeightValue = style.lineHeight ?? 1.28;
  const letterSpacingValue = style.letterSpacing ?? 0;
  const textColorValue = style.textColor || '#FBFBFD';
  const fontWeightValue =
    style.fontWeight ?? (style.fontFamily === 'serif' || style.fontFamily === 'playfair' ? 600 : 700);

  // Reset autoFitScale whenever the slide content or typography preferences change
  useLayoutEffect(() => {
    setAutoFitScale(1);
  }, [
    slide?.id,
    slide?.lines.length,
    itemTitle,
    style.fontFamily,
    style.fontSizeScale,
    style.fontWeight,
    style.lineHeight,
    style.letterSpacing,
    style.showChords,
    style.autoFit,
    compact,
  ]);

  // Adaptive shrink-to-fit measurement so overflowing text automatically fits inside 16:9 stage
  useLayoutEffect(() => {
    if (style.autoFit === false || !stageRef.current || !contentRef.current) return;
    if (isVideoSlide || isMediaSlide || showLogo || blackout || clearText) return;

    const measure = () => {
      const stage = stageRef.current;
      const content = contentRef.current;
      if (!stage || !content) return;

      const reserveY = stage.clientHeight * ((padYPct * 2) / 100);
      const maxH = Math.max(40, stage.clientHeight - reserveY);
      const maxW = Math.max(60, stage.clientWidth * (areaWidthPct / 100));

      const naturalH = content.scrollHeight;
      const naturalW = content.scrollWidth;

      if (naturalH > maxH || naturalW > maxW) {
        const ratioH = naturalH > 0 ? maxH / naturalH : 1;
        const ratioW = naturalW > 0 ? maxW / naturalW : 1;
        const needed = Math.min(ratioH, ratioW) * 0.94;
        setAutoFitScale((prev) => {
          const next = Math.max(0.42, Number((prev * needed).toFixed(3)));
          return Math.abs(prev - next) > 0.02 && next < prev ? next : prev;
        });
      }
    };

    const rafId = window.requestAnimationFrame(measure);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      observer = new ResizeObserver(measure);
      observer.observe(stageRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [
    autoFitScale,
    style.autoFit,
    isVideoSlide,
    isMediaSlide,
    showLogo,
    blackout,
    clearText,
    compact,
    slide,
    areaWidthPct,
    padYPct,
  ]);

  const beginHandleDrag = (
    e: React.PointerEvent<HTMLElement>,
    kind: 'left' | 'right' | 'corner',
    sideSign: number
  ) => {
    if (!interactiveResize || !onResizeStyle || !stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setIsDraggingHandle(true);
    dragStateRef.current = {
      kind,
      sideSign,
      startX: e.clientX,
      startY: e.clientY,
      startWidthPct: areaWidthPct,
      startScale: baseScale,
      ratio: baseScale / Math.max(20, areaWidthPct),
      stageWidth: Math.max(200, stageRef.current.clientWidth),
      stageHeight: Math.max(120, stageRef.current.clientHeight),
    };
  };

  const moveHandleDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !onResizeStyle) return;
    e.preventDefault();
    e.stopPropagation();

    const dxPx = (e.clientX - drag.startX) * drag.sideSign;
    const multiplier = style.textAlign === 'center' ? 2 : 1;
    const deltaPct = (dxPx / drag.stageWidth) * 100 * multiplier;
    const nextWidthPct = Math.round(
      Math.max(35, Math.min(96, drag.startWidthPct + deltaPct))
    );

    if (drag.kind === 'corner') {
      // Canva-style corner drag scales font size AND box width together
      const widthRatio = nextWidthPct / Math.max(20, drag.startWidthPct);
      const nextScale = Number(
        Math.max(0.55, Math.min(2.0, drag.startScale * widthRatio)).toFixed(2)
      );
      if (isLocked) {
        onResizeStyle({ textAreaWidthPct: nextWidthPct, fontSizeScale: nextScale });
      } else {
        const dyPx = e.clientY - drag.startY;
        const scaleFromY = drag.startScale + (dyPx / drag.stageHeight) * 1.4;
        const blendedScale = Number(
          Math.max(0.55, Math.min(2.0, scaleFromY)).toFixed(2)
        );
        onResizeStyle({ textAreaWidthPct: nextWidthPct, fontSizeScale: blendedScale });
      }
      return;
    }

    // Left / right side bar drag
    if (isLocked) {
      const nextScale = Number(
        Math.max(0.55, Math.min(2.0, nextWidthPct * drag.ratio)).toFixed(2)
      );
      onResizeStyle({ textAreaWidthPct: nextWidthPct, fontSizeScale: nextScale });
    } else {
      onResizeStyle({ textAreaWidthPct: nextWidthPct });
    }
  };

  const endHandleDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragStateRef.current) return;
    e.stopPropagation();
    dragStateRef.current = null;
    setIsDraggingHandle(false);
  };

  const textShadowCss = style.textShadow
    ? compact
      ? '0 1px 6px rgba(0,0,0,0.85)'
      : '0 4px 24px rgba(0,0,0,0.9), 0 1px 4px rgba(0,0,0,0.95)'
    : 'none';

  const renderLine = (line: SlideLine, index: number) => {
    const hasAnyChord = style.showChords && line.segments.some((s) => Boolean(s.chord));

    if (!hasAnyChord) {
      return (
        <div
          key={`${index}-${line.plain}`}
          className="w-full break-words"
          style={{
            lineHeight: lineHeightValue,
            letterSpacing: `${letterSpacingValue}em`,
            textShadow: textShadowCss,
          }}
        >
          {line.plain}
        </div>
      );
    }

    return (
      <div
        key={`${index}-${line.raw}`}
        className="flex flex-wrap items-end w-full"
        style={{
          lineHeight: Math.max(1.08, lineHeightValue - 0.06),
          letterSpacing: `${letterSpacingValue}em`,
          justifyContent: style.textAlign === 'center' ? 'center' : 'flex-start',
          rowGap: compact ? '0.2rem' : '0.45rem',
        }}
      >
        {line.segments.map((seg, segIdx) => {
          const textDisplay = seg.text.replace(/ /g, '\u00A0');
          return (
            <span
              key={segIdx}
              className="inline-flex flex-col items-start justify-end align-bottom"
            >
              <span
                className="font-mono font-semibold leading-none select-none"
                style={{
                  color: style.chordColor || '#F5C463',
                  fontSize: chordFontSizeCss,
                  minHeight: '1em',
                  marginBottom: compact ? '0.06rem' : '0.2rem',
                  textShadow: '0 2px 10px rgba(0,0,0,0.95)',
                }}
              >
                {seg.chord || '\u00A0'}
              </span>
              <span style={{ textShadow: textShadowCss }}>
                {textDisplay || '\u00A0'}
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  const verticalAlignClass =
    style.verticalAlign === 'top'
      ? 'justify-start'
      : style.verticalAlign === 'bottom'
      ? 'justify-end'
      : 'justify-center';

  return (
    <div
      ref={stageRef}
      className={`relative w-full h-full overflow-hidden select-none bg-[#0A0D12] ${className}`}
      style={{
        backgroundColor: isMediaSlide || isVideoSlide
          ? '#000000'
          : !isImage && backgroundKind === 'solid'
          ? backgroundUrl || '#0A0D12'
          : '#0A0D12',
      }}
    >
      {/* Temporary Video layer (Video Beam playback from local ObjectURL) */}
      {isVideoSlide && mediaVideoUrl && (
        <video
          ref={videoRef}
          src={mediaVideoUrl}
          playsInline
          loop={Boolean(videoLoop)}
          muted={compact ? true : Boolean(videoMuted)}
          className={`absolute inset-0 w-full h-full object-contain bg-black transition-opacity duration-200 ${
            blackout || clearText ? 'opacity-0' : 'opacity-100'
          }`}
        />
      )}

      {/* Presentation image / PDF page layer */}
      {isMediaSlide && !blackout && !clearText && (
        <img
          src={mediaImageUrl}
          alt={itemTitle || 'Diapositiva'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-contain bg-black"
        />
      )}

      {/* Background image layer */}
      {isImage && (
        <img
          src={backgroundUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {/* Fallback atmospheric gradient if image fails */}
      {!isMediaSlide && !isVideoSlide && backgroundKind === 'image' && imageFailed && (
        <div className="absolute inset-0 bg-gradient-to-b from-[#131926] via-[#0E131D] to-[#080A0F]" />
      )}

      {/* Measured contrast scrim for projection legibility */}
      {isImage && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(to bottom, rgba(6,8,12,${Math.min(0.88, style.scrimOpacity + 0.14)}) 0%, rgba(6,8,12,${style.scrimOpacity}) 48%, rgba(6,8,12,${Math.min(0.92, style.scrimOpacity + 0.24)}) 100%)`,
          }}
        />
      )}

      {/* Content layer */}
      {!blackout && !clearText && !isMediaSlide && !isVideoSlide && (
        <div
          className={`absolute inset-0 flex flex-col ${
            isDraggingHandle ? '' : 'transition-all duration-150'
          } ${verticalAlignClass} ${
            style.textAlign === 'center' ? 'items-center' : 'items-start'
          }`}
          style={{
            fontFamily: getFontFamilyCss(style.fontFamily),
            textAlign: style.textAlign,
            color: textColorValue,
            fontWeight: fontWeightValue,
            paddingLeft: style.textAlign === 'left' ? (compact ? '4%' : '4%') : '2%',
            paddingRight: '2%',
            paddingTop: compact ? `${Math.max(2.5, padYPct * 0.8).toFixed(1)}%` : `${padYPct.toFixed(1)}%`,
            paddingBottom: compact ? `${Math.max(2.5, padYPct * 0.8).toFixed(1)}%` : `${padYPct.toFixed(1)}%`,
          }}
        >
          {showLogo ? (
            <div className="flex flex-col items-center justify-center text-center">
              <div
                className={`tracking-tight font-semibold text-[#F6E8C9] ${
                  compact ? 'text-sm' : 'text-[clamp(2rem,5vw,4.5rem)]'
                }`}
                style={{
                  fontFamily: 'var(--font-serif-proj)',
                  textShadow: '0 4px 28px rgba(0,0,0,0.85)',
                }}
              >
                {logoText || 'LumenCulto'}
              </div>
              {!compact && (
                <div className="mt-3 text-base tracking-[0.18em] text-[#E6D5B2]/80">
                  Bienvenidos
                </div>
              )}
            </div>
          ) : slide && slide.lines.length > 0 ? (
            <div
              ref={contentRef}
              className={`relative flex flex-col ${
                isDraggingHandle ? '' : 'transition-all duration-150'
              } ${
                style.textAlign === 'center' ? 'items-center' : 'items-start'
              } ${compact ? 'gap-0.5' : 'gap-[0.32em]'} ${
                showBoundsGuide || interactiveResize
                  ? isLocked
                    ? 'border border-[#D9A441]/85 rounded-md px-3 py-2 bg-black/15'
                    : 'border border-dashed border-[#60A5FA]/85 rounded-md px-3 py-2 bg-black/15'
                  : ''
              }`}
              style={{
                fontSize: fontSizeCss,
                width: `${areaWidthPct}%`,
                maxWidth: '96%',
              }}
            >
              {slide.lines.map((line, idx) => renderLine(line, idx))}

              {/* Canva-style side & corner resize handles (Typography preview only) */}
              {interactiveResize && (
                <>
                  {/* Left width handle */}
                  <div
                    role="slider"
                    aria-label="Ajustar ancho desde la izquierda"
                    aria-valuenow={Math.round(areaWidthPct)}
                    onPointerDown={(e) => beginHandleDrag(e, 'left', -1)}
                    onPointerMove={moveHandleDrag}
                    onPointerUp={endHandleDrag}
                    onPointerCancel={endHandleDrag}
                    className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-10 flex items-center justify-center cursor-ew-resize touch-none z-20"
                    title="Arrastra para ajustar el ancho"
                  >
                    <span
                      className={`w-1.5 h-6 rounded-full shadow ${
                        isLocked ? 'bg-[#D9A441]' : 'bg-[#60A5FA]'
                      }`}
                    />
                  </div>

                  {/* Right width handle */}
                  <div
                    role="slider"
                    aria-label="Ajustar ancho desde la derecha"
                    aria-valuenow={Math.round(areaWidthPct)}
                    onPointerDown={(e) => beginHandleDrag(e, 'right', 1)}
                    onPointerMove={moveHandleDrag}
                    onPointerUp={endHandleDrag}
                    onPointerCancel={endHandleDrag}
                    className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-10 flex items-center justify-center cursor-ew-resize touch-none z-20"
                    title="Arrastra para ajustar el ancho"
                  >
                    <span
                      className={`w-1.5 h-6 rounded-full shadow ${
                        isLocked ? 'bg-[#D9A441]' : 'bg-[#60A5FA]'
                      }`}
                    />
                  </div>

                  {/* 4 Corner handles (Canva proportional resize) */}
                  {(
                    [
                      ['-left-1.5 -top-1.5 cursor-nwse-resize', -1],
                      ['-right-1.5 -top-1.5 cursor-nesw-resize', 1],
                      ['-left-1.5 -bottom-1.5 cursor-nesw-resize', -1],
                      ['-right-1.5 -bottom-1.5 cursor-nwse-resize', 1],
                    ] as [string, number][]
                  ).map(([posClass, sign], idx) => (
                    <div
                      key={idx}
                      onPointerDown={(e) => beginHandleDrag(e, 'corner', sign)}
                      onPointerMove={moveHandleDrag}
                      onPointerUp={endHandleDrag}
                      onPointerCancel={endHandleDrag}
                      className={`absolute ${posClass} w-3.5 h-3.5 rounded-full border-2 border-[#0B0E13] shadow touch-none z-20 ${
                        isLocked ? 'bg-[#F5C463]' : 'bg-[#93C5FD]'
                      }`}
                      title={
                        isLocked
                          ? 'Arrastra esquina para ampliar letra y ancho juntos'
                          : 'Arrastra esquina para ajustar letra y ancho'
                      }
                    />
                  ))}
                </>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Subtle footer reference / title */}
      {!blackout &&
        !clearText &&
        !showLogo &&
        !isVideoSlide &&
        style.showReference &&
        slide &&
        (itemReference || itemTitle) && (
          <div
            className={`absolute bottom-0 inset-x-0 flex items-center justify-between pointer-events-none ${
              compact ? 'px-3 py-1.5 text-[9px]' : 'px-[4%] py-[2.2%] text-[clamp(0.75rem,1.2vw,1.1rem)]'
            }`}
            style={{
              color: 'rgba(245, 247, 250, 0.72)',
              textShadow: '0 2px 8px rgba(0,0,0,0.9)',
            }}
          >
            <span className="truncate font-medium tracking-wide">
              {itemReference || itemTitle}
            </span>
            {payload.totalSlides > 0 && !compact && (
              <span className="tabular-nums opacity-70 ml-4 shrink-0">
                {payload.slideIndex + 1} / {payload.totalSlides}
              </span>
            )}
          </div>
        )}

      {/* Blackout overlay */}
      <div
        className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-200 ${
          blackout ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
