import React, { useCallback, useRef } from 'react';

interface ResizeHandleProps {
  orientation: 'vertical' | 'horizontal';
  onDelta: (delta: number) => void;
  onReset?: () => void;
  title?: string;
  className?: string;
}

/**
 * Tactile hairline splitter allowing operators to resize every workspace pane freely.
 * Shows a subtle amber-gold tentative guide line on hover/drag and resets on double-click.
 */
export const ResizeHandle: React.FC<ResizeHandleProps> = ({
  orientation,
  onDelta,
  onReset,
  title = 'Arrastra para ajustar el tamaño (doble clic para restablecer)',
  className = '',
}) => {
  const lastPosRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingRef.current = true;
      lastPosRef.current = orientation === 'vertical' ? e.clientX : e.clientY;
      document.body.style.userSelect = 'none';
      document.body.style.cursor =
        orientation === 'vertical' ? 'col-resize' : 'row-resize';
    },
    [orientation]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current || lastPosRef.current === null) return;
      const current = orientation === 'vertical' ? e.clientX : e.clientY;
      const delta = current - lastPosRef.current;
      if (delta !== 0) {
        lastPosRef.current = current;
        onDelta(delta);
      }
    },
    [orientation, onDelta]
  );

  const stopDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    lastPosRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  }, []);

  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        title={title}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onDoubleClick={onReset}
        className={`group relative hidden lg:flex items-center justify-center w-[7px] -mx-[3px] z-20 cursor-col-resize shrink-0 touch-none ${className}`}
      >
        <span className="h-full w-px bg-[#1F2633] group-hover:w-[2px] group-hover:bg-[#D9A441] group-active:w-[2px] group-active:bg-[#E5B454] transition-colors duration-150" />
      </div>
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      title={title}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onDoubleClick={onReset}
      className={`group relative flex items-center justify-center h-[9px] -my-[4px] z-20 cursor-row-resize shrink-0 touch-none ${className}`}
    >
      <span className="w-full h-px bg-[#1F2633] group-hover:h-[2px] group-hover:bg-[#D9A441] group-active:h-[2px] group-active:bg-[#E5B454] transition-colors duration-150" />
    </div>
  );
};
