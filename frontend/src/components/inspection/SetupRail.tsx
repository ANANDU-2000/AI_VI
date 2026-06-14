import { useEffect, useState } from 'react';
import DropZone from '../DropZone';
import SurfaceCard from '../layout/SurfaceCard';
import { theme, typography } from '../../styles/theme';
import { statusBadge } from '../../styles/industrial';
import type { AlgorithmInfo, InputMode } from '../../types';

const INPUT_SOURCES: { id: InputMode; label: string }[] = [
  { id: 'camera', label: 'Live Camera' },
  { id: 'video', label: 'Video File' },
  { id: 'image', label: 'Image Batch' },
];

interface SetupRailProps {
  referenceFile: File | null;
  onReferenceChange: (file: File | null) => void;
  inputSource: InputMode;
  onInputSourceChange: (mode: InputMode) => void;
  algorithms: AlgorithmInfo[];
  selected: string[];
  onToggleAlgo: (id: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
  family: string;
  onFamilyChange: (f: string) => void;
  familyChips: string[];
}

export default function SetupRail({
  referenceFile,
  onReferenceChange,
  inputSource,
  onInputSourceChange,
  algorithms,
  selected,
  onToggleAlgo,
  search,
  onSearchChange,
  family,
  onFamilyChange,
  familyChips,
}: SetupRailProps) {
  return (
    <SurfaceCard style={{ height: '100%', overflow: 'hidden' }} padding={12}>
      <p style={{ ...typography.caption, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Setup</p>
      <div style={{ flexShrink: 0, marginBottom: 8 }}>
        <DropZone
          label="Reference image"
          accept="image/*"
          file={referenceFile}
          onChange={(f) => onReferenceChange(f[0] ?? null)}
        />
      </div>
      <div style={{ flexShrink: 0, marginBottom: 8 }}>
        <p style={{ fontSize: 12, fontWeight: 500, color: theme.colors.textMuted, marginBottom: 6 }}>Input source</p>
        <div style={{ display: 'flex', gap: 4 }}>
          {INPUT_SOURCES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onInputSourceChange(s.id)}
              style={{
                flex: 1,
                padding: '6px 8px',
                fontSize: 11,
                fontWeight: 500,
                borderRadius: theme.radius.sm,
                border: 'none',
                background: inputSource === s.id ? theme.colors.activeBg : theme.colors.panel,
                color: inputSource === s.id ? theme.colors.primary : theme.colors.textSecondary,
                cursor: 'pointer',
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <p style={{ fontSize: 12, fontWeight: 500, color: theme.colors.textMuted, marginBottom: 6, flexShrink: 0 }}>Algorithms</p>
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search…"
          style={{
            padding: '8px 10px',
            border: `1px solid ${theme.colors.border}`,
            borderRadius: theme.radius.sm,
            fontSize: 13,
            marginBottom: 6,
            flexShrink: 0,
          }}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6, flexShrink: 0 }}>
          {familyChips.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFamilyChange(family === f ? '' : f)}
              style={{
                fontSize: 10,
                padding: '3px 8px',
                borderRadius: 999,
                border: 'none',
                background: family === f ? theme.colors.primary : theme.colors.panel,
                color: family === f ? 'white' : theme.colors.textSecondary,
                cursor: 'pointer',
              }}
            >
              {f.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
          {algorithms.map((a) => (
            <label
              key={a.id}
              style={{
                display: 'block',
                padding: 8,
                marginBottom: 4,
                borderRadius: theme.radius.sm,
                background: selected.includes(a.id) ? theme.colors.activeBg : 'transparent',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              <input type="checkbox" checked={selected.includes(a.id)} onChange={() => onToggleAlgo(a.id)} style={{ marginRight: 8 }} />
              <span style={{ fontWeight: 500 }}>{a.name}</span>
              <span style={{ ...statusBadge(a.implementation_status ?? 'planned'), marginLeft: 6 }}>{a.implementation_status}</span>
            </label>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}

export function SetupSummaryPanel({
  selectedCount,
  inputSource,
  openaiReady,
  referenceFile,
}: {
  selectedCount: number;
  inputSource: InputMode;
  openaiReady: boolean;
  referenceFile: File | null;
}) {
  return (
    <SurfaceCard style={{ height: '100%' }} padding={16}>
      <p style={{ ...typography.caption, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>Ready to start</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {[
          ['Algorithms', selectedCount],
          ['Input', inputSource],
          ['Reference', referenceFile ? 'Uploaded' : 'Missing'],
        ].map(([label, val]) => (
          <div key={String(label)}>
            <div style={{ fontSize: 12, color: theme.colors.textMuted, marginBottom: 2 }}>{label}</div>
            <div style={{ fontSize: 16, fontWeight: 500, color: theme.colors.text, textTransform: 'capitalize' }}>{String(val)}</div>
          </div>
        ))}
        <span style={statusBadge(openaiReady ? 'live' : 'requires_api_key')}>
          {openaiReady ? 'OpenAI ready' : 'OpenAI key missing'}
        </span>
      </div>
    </SurfaceCard>
  );
}

export function SetupReferenceThumbnail({ file }: { file: File | null }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <SurfaceCard style={{ height: '100%' }} title="Live Inspection Zone">
      {!file || !url ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: theme.colors.textMuted, fontSize: 14, textAlign: 'center', padding: 16 }}>
          <p style={{ margin: 0, fontWeight: 500, color: theme.colors.textSecondary }}>Configure and start</p>
          <p style={{ margin: '8px 0 0', fontSize: 12 }}>Upload reference in setup rail, then Start Inspection</p>
        </div>
      ) : (
        <img src={url} alt="Reference" style={{ width: '100%', height: '100%', objectFit: 'contain', flex: 1, minHeight: 0 }} />
      )}
    </SurfaceCard>
  );
}
