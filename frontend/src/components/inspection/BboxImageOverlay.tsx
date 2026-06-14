import { useEffect, useRef, type CSSProperties } from 'react';
import type { BoundingBox } from '../../types';
import { computeLetterboxLayout, drawBoundingBoxesOnCanvas } from '../../utils/bboxOverlay';

interface BboxImageOverlayProps {
  src: string;
  boxes: BoundingBox[];
  alt?: string;
  style?: CSSProperties;
}

export default function BboxImageOverlay({ src, boxes, alt = '', style }: BboxImageOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const redraw = () => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!container || !canvas || !img || !img.complete || !img.naturalWidth) return;

    const displayW = container.clientWidth;
    const displayH = container.clientHeight;
    if (!displayW || !displayH) return;

    canvas.width = displayW;
    canvas.height = displayH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const layout = computeLetterboxLayout(displayW, displayH, img.naturalWidth, img.naturalHeight);
    drawBoundingBoxesOnCanvas(ctx, boxes, layout, true);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(redraw);
    ro.observe(container);
    return () => ro.disconnect();
  }, [boxes, src]);

  useEffect(() => {
    redraw();
  }, [boxes, src]);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 60,
        background: '#F8FAFC',
        overflow: 'hidden',
        ...style,
      }}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onLoad={redraw}
        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
      />
      <canvas
        ref={canvasRef}
        className="bbox-canvas"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }}
      />
    </div>
  );
}
