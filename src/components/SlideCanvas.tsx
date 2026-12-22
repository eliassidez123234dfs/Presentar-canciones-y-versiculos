import React, { useState } from 'react';
import { LiveProjectionPayload, SlideLine } from '../types/worship';

interface SlideCanvasProps {
  payload: LiveProjectionPayload;
  compact?: boolean;
  className?: string;
}

function getFontFamilyCss(family: LiveProjectionPayload['style']['fontFamily']): string {
  switch (family) {
    case 'serif':
      return 'var(--font-serif-proj)';
    case 'condensed':
      return 'var(--font-condensed-proj)';
    default:
      return 'var(--font-display)';
  }
}

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  payload,
  compact = false,
  className = '',
}) => {
  const [imageFailed, setImageFailed] = useState(false);

  const {
    slide,
    mediaImageUrl,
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

  const isMediaSlide = Boolean(mediaImageUrl) && !showLogo;
  const isImage = !isMediaSlide && backgroundKind === 'image' && Boolean(backgroundUrl) && !imageFailed;
  const lineCount = slide?.lines.length ?? 0;

  // Responsive typography tuned cleanly for both compact 16:9 preview and fullscreen Video Beam
  const baseScale = style.fontSizeScale || 1;
  const lineAdjustment = lineCount >= 4 ? 0.8 : lineCount === 3 ? 0.92 : 1.06;
  const fontSizeCss = compact
    ? `${(0.76 * baseScale * lineAdjustment).toFixed(3)}rem`
    : `clamp(1.6rem, ${(4.35 * baseScale * lineAdjustment).toFixed(2)}vw, ${(5.2 * baseScale * lineAdjustment).toFixed(2)}rem)`;

  const chordFontSizeCss = compact
    ? `${(0.52 * baseScale * lineAdjustment).toFixed(3)}rem`
    : `clamp(0.95rem, ${(2.1 * baseScale * lineAdjustment).toFixed(2)}vw, ${(2.4 * baseScale * lineAdjustment).toFixed(2)}rem)`;

  const renderLine = (line: SlideLine, index: number) => {
    const hasAnyChord = style.showChords && line.segments.some((s) => Boolean(s.chord));

    if (!hasAnyChord) {
      return (
        <div
          key={`${index}-${line.plain}`}
          className="leading-[1.28] tracking-[0.005em]"
          style={{
            textShadow: style.textShadow
              ? compact
                ? '0 1px 6px rgba(0,0,0,0.85)'
                : '0 4px 24px rgba(0,0,0,0.9), 0 1px 4px rgba(0,0,0,0.95)'
              : 'none',
          }}
        >
          {line.plain}
        </div>
      );
    }

    return (
      <div
        key={`${index}-${line.raw}`}
        className="flex flex-wrap items-end leading-[1.22]"
        style={{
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
              <span
                style={{
                  textShadow: style.textShadow
                    ? compact
                      ? '0 1px 6px rgba(0,0,0,0.85)'
                      : '0 4px 24px rgba(0,0,0,0.9), 0 1px 4px rgba(0,0,0,0.95)'
                    : 'none',
                }}
              >
                {textDisplay || '\u00A0'}
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none bg-[#0A0D12] ${className}`}
      style={{
        backgroundColor: isMediaSlide
          ? '#000000'
          : !isImage && backgroundKind === 'solid'
          ? backgroundUrl || '#0A0D12'
          : '#0A0D12',
      }}
    >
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
      {!isMediaSlide && backgroundKind === 'image' && imageFailed && (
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
      {!blackout && !clearText && !isMediaSlide && (
        <div
          className={`absolute inset-0 flex flex-col transition-opacity duration-200 ${
            style.verticalAlign === 'bottom' ? 'justify-end' : 'justify-center'
          } ${compact ? 'px-5 py-4' : 'px-[7%] py-[6%]'}`}
          style={{
            fontFamily: getFontFamilyCss(style.fontFamily),
            textAlign: style.textAlign,
            color: '#FBFBFD',
            fontWeight: style.fontFamily === 'serif' ? 600 : 700,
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
              className={`w-full flex flex-col ${
                style.textAlign === 'center' ? 'items-center' : 'items-start'
              } ${compact ? 'gap-1' : 'gap-[0.36em]'}`}
              style={{ fontSize: fontSizeCss }}
            >
              {slide.lines.map((line, idx) => renderLine(line, idx))}
            </div>
          ) : null}
        </div>
      )}

      {/* Subtle footer reference / title */}
      {!blackout && !clearText && !showLogo && style.showReference && slide && (itemReference || itemTitle) && (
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
