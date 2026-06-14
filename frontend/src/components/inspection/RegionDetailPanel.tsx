import { X } from 'lucide-react';
import { imageUrl } from '../../api/client';
import { theme } from '../../styles/theme';
import type { RegionFinding } from '../../types';

interface RegionDetailPanelProps {
  region: RegionFinding | null;
  referencePath?: string | null;
  capturedPath?: string | null;
  diffPath?: string | null;
  heatmapPath?: string | null;
  onClose: () => void;
}

function Patch({ label, path }: { label: string; path?: string | null }) {
  return (
    <div>
      <p style={{ fontSize: 10, fontWeight: 600, color: theme.colors.textMuted, marginBottom: 4 }}>{label}</p>
      {path ? (
        <img src={imageUrl(path)} alt={label} style={{ width: '100%', height: 72, objectFit: 'contain', borderRadius: 6, background: theme.colors.panel }} />
      ) : (
        <div style={{ height: 72, background: theme.colors.panel, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: theme.colors.textMuted }}>
          —
        </div>
      )}
    </div>
  );
}

export default function RegionDetailPanel({ region, referencePath, capturedPath, diffPath, heatmapPath, onClose }: RegionDetailPanelProps) {
  if (!region) return null;
  const b = region.bbox;

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.35)', zIndex: 1002 }} />
      <div
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 'min(360px, 92vw)',
          background: theme.colors.card,
          boxShadow: theme.shadow.md,
          zIndex: 1003,
          overflowY: 'auto',
          padding: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Region · {region.type}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>
        <div style={{ fontSize: 12, lineHeight: 1.7, fontFamily: 'monospace' }}>
          <div>BBox: {b.x}, {b.y} · {b.w}×{b.h} px</div>
          <div>Area: {region.area_px2} px² ({region.area_pct}%)</div>
          <div>Severity: {region.severity} ({region.severity_score}/100)</div>
          <div>Algorithms: {region.algorithms.join(', ')}</div>
        </div>
        {region.llm_description && (
          <p style={{ fontSize: 12, color: theme.colors.textSecondary, marginTop: 10, fontStyle: 'italic' }}>{region.llm_description}</p>
        )}
        {region.metrics && Object.keys(region.metrics).length > 0 && (
          <div style={{ marginTop: 10, fontSize: 11, fontFamily: 'monospace' }}>
            {Object.entries(region.metrics).map(([k, v]) => (
              <div key={k}>
                {k}: {String(v)}
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
          <Patch label="Golden patch" path={referencePath} />
          <Patch label="Captured patch" path={capturedPath} />
          <Patch label="Diff" path={diffPath} />
          <Patch label="Heatmap" path={heatmapPath} />
        </div>
      </div>
    </>
  );
}
