import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { globalSearch } from '../api/client';
import { industrial } from '../styles/industrial';

interface SearchResult {
  type: string;
  id: number | string;
  label: string;
  path: string;
}

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      if (q.length < 1) {
        setResults([]);
        return;
      }
      globalSearch(q).then((r) => setResults(r.results ?? [])).catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q, open]);

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,23,42,0.4)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: 120,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 480,
          background: industrial.card,
          border: `1px solid ${industrial.border}`,
          borderRadius: 10,
          overflow: 'hidden',
          boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tickets, algorithms, sessions…"
          style={{
            width: '100%',
            padding: '12px 16px',
            border: 'none',
            borderBottom: `1px solid ${industrial.border}`,
            fontSize: 14,
            outline: 'none',
          }}
        />
        <div style={{ maxHeight: 320, overflow: 'auto' }}>
          {results.length === 0 ? (
            <p style={{ padding: 16, color: industrial.textMuted, fontSize: 13 }}>Type to search (Ctrl+K)</p>
          ) : (
            results.map((r) => (
              <button
                key={`${r.type}-${r.id}`}
                type="button"
                onClick={() => {
                  navigate(r.path);
                  onClose();
                }}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 16px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  borderBottom: `1px solid ${industrial.border}`,
                  fontSize: 13,
                }}
              >
                <span style={{ fontSize: 10, color: industrial.textMuted, marginRight: 8 }}>{r.type}</span>
                {r.label}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
