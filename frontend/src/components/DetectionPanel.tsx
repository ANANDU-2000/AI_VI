import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { imageUrl } from '../api/client';
import type { BoundingBox } from '../types';

interface DetectionPanelProps {
  title: string;
  imagePath?: string;
  placeholder?: string;
  boundingBoxes?: BoundingBox[];
  overlayMode?: boolean;
  caption?: string;
  headerAction?: ReactNode;
}

export default function DetectionPanel({
  title,
  imagePath,
  placeholder,
  boundingBoxes = [],
  overlayMode = false,
  caption,
  headerAction,
}: DetectionPanelProps) {
  const src = imagePath ? imageUrl(imagePath) : '';
  const imgRef = useRef<HTMLImageElement>(null);
  const [scale, setScale] = useState({ x: 1, y: 1 });

  const updateScale = useCallback(() => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth) return;
    setScale({
      x: img.clientWidth / img.naturalWidth,
      y: img.clientHeight / img.naturalHeight,
    });
  }, []);

  useEffect(() => {
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [src, updateScale]);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4, marginBottom: 4, flexShrink: 0 }}>
        <div>
          <h3 style={{ fontSize: 10, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>
            {title}
          </h3>
          {caption && <p style={{ fontSize: 9, color: '#94A3B8', margin: '2px 0 0' }}>{caption}</p>}
        </div>
        {headerAction}
      </div>
      <div
        style={{
          flex: 1,
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
          borderRadius: 6,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 0,
        }}
      >
        {src ? (
          <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img
              ref={imgRef}
              src={src}
              alt={title}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              onLoad={updateScale}
            />
            {overlayMode &&
              boundingBoxes.map((box, i) => (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: box.x * scale.x,
                    top: box.y * scale.y,
                    width: box.w * scale.x,
                    height: box.h * scale.y,
                    border: `2px solid ${box.color === 'green' ? '#16A34A' : '#DC2626'}`,
                    pointerEvents: 'none',
                  }}
                  title={box.label}
                />
              ))}
          </div>
        ) : (
          <span style={{ color: '#94A3B8', fontSize: 12 }}>{placeholder || 'No image'}</span>
        )}
      </div>
    </div>
  );
}
