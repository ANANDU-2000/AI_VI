import { Loader2, Sparkles } from 'lucide-react';
import { theme } from '../../styles/theme';

export interface GoldenProfileSummary {
  category_name: string;
  subcategory?: string;
  confidence: number;
  side_count: number;
  width_px: number;
  height_px: number;
  aspect_ratio: number;
  pixel_area: number;
  dominant_colors: number[][];
  edge_segment_count?: number;
}

function labToCss(l: number, a: number, b: number): string {
  const L = (l / 255) * 100;
  const A = a - 128;
  const B = b - 128;
  return `lab(${L.toFixed(1)}% ${A.toFixed(1)} ${B.toFixed(1)})`;
}

interface GoldenAnalysisCardProps {
  summary: GoldenProfileSummary | null;
  building: boolean;
  error?: string | null;
  onBuild: () => void;
  buildDisabled?: boolean;
}

export default function GoldenAnalysisCard({ summary, building, error, onBuild, buildDisabled }: GoldenAnalysisCardProps) {
  if (building) {
    return (
      <div className="card" style={{ padding: 12, marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: theme.colors.primary }}>
          <Loader2 size={14} className="animate-spin" />
          Analyzing golden image…
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="card" style={{ padding: 12, marginTop: 8 }}>
        <p style={{ fontSize: 11, color: theme.colors.textSecondary, margin: '0 0 8px' }}>
          Extract shape, color, texture, and edge features from the golden reference.
        </p>
        {error && <p style={{ fontSize: 11, color: theme.colors.fail, marginBottom: 8 }}>{error}</p>}
        <button
          type="button"
          onClick={onBuild}
          disabled={buildDisabled}
          style={{
            width: '100%',
            padding: '8px 12px',
            fontSize: 12,
            fontWeight: 600,
            border: `1px solid ${theme.colors.primary}`,
            borderRadius: 8,
            background: theme.colors.activeBg,
            color: theme.colors.primary,
            cursor: buildDisabled ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <Sparkles size={14} /> Build Golden Profile
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 12, marginTop: 8, borderLeft: `3px solid ${theme.colors.pass}` }}>
      <p style={{ fontSize: 11, fontWeight: 700, color: theme.colors.pass, margin: '0 0 8px', textTransform: 'uppercase' }}>
        Golden profile ready
      </p>
      <div style={{ fontSize: 12, lineHeight: 1.6 }}>
        <div>
          <strong>Category:</strong> {summary.category_name}
          {summary.subcategory ? ` · ${summary.subcategory}` : ''}
          <span style={{ color: theme.colors.textMuted, marginLeft: 6 }}>
            ({Math.round(summary.confidence * 100)}%)
          </span>
        </div>
        <div>
          <strong>Shape:</strong> {summary.side_count} sides · {Math.round(summary.width_px)}×{Math.round(summary.height_px)} px · ratio{' '}
          {summary.aspect_ratio.toFixed(2)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 600 }}>Colors:</span>
          {summary.dominant_colors.slice(0, 5).map((c, i) => (
            <span
              key={i}
              title={`LAB ${c.map((v) => Math.round(v)).join(', ')}`}
              style={{
                width: 18,
                height: 18,
                borderRadius: 4,
                border: `1px solid ${theme.colors.border}`,
                background: labToCss(c[0] ?? 128, c[1] ?? 128, c[2] ?? 128),
              }}
            />
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={onBuild}
        disabled={buildDisabled}
        style={{
          marginTop: 8,
          fontSize: 10,
          color: theme.colors.textSecondary,
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          textDecoration: 'underline',
        }}
      >
        Rebuild profile
      </button>
    </div>
  );
}
