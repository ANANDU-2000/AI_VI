import type { AlgorithmInfo } from '../types';

interface AlgorithmSelectorProps {
  algorithms: AlgorithmInfo[];
  selected: string[];
  onChange: (ids: string[]) => void;
}

export default function AlgorithmSelector({ algorithms, selected, onChange }: AlgorithmSelectorProps) {
  const toggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflow: 'visible' }}>
      {algorithms.map((algo) => {
        const disabled = algo.mode === 'with_ai' && !algo.available;
        const isSelected = selected.includes(algo.id);
        return (
          <label
            key={algo.id}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: 10,
              borderRadius: 8,
              border: `1px solid ${isSelected ? '#2563EB' : '#DBEAFE'}`,
              background: isSelected ? '#EEF2FF' : 'white',
              cursor: disabled ? 'not-allowed' : 'pointer',
              opacity: disabled ? 0.5 : 1,
            }}
          >
            <input
              type="checkbox"
              checked={isSelected}
              disabled={disabled}
              onChange={() => !disabled && toggle(algo.id)}
              style={{ marginTop: 4, accentColor: '#2563EB' }}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#0F172A' }}>{algo.name}</span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: 4,
                    background: algo.mode === 'without_ai' ? '#DBEAFE' : algo.mode === 'with_ai' ? '#EDE9FE' : '#FFEDD5',
                    color: algo.mode === 'without_ai' ? '#2563EB' : algo.mode === 'with_ai' ? '#7C3AED' : '#EA580C',
                  }}
                >
                  {algo.mode === 'without_ai' ? 'RULE' : algo.mode === 'with_ai' ? 'AI' : 'FUSION'}
                </span>
              </div>
              <p style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>{algo.description}</p>
            </div>
          </label>
        );
      })}
    </div>
  );
}
