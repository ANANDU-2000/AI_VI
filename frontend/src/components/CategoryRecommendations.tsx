import type { CategoryRecommendations } from '../types';

interface Props {
  recommendations: CategoryRecommendations | null;
  onApply: (algorithmIds: string[]) => void;
  onAssign?: () => void;
}

export default function CategoryRecommendationsBanner({ recommendations, onApply, onAssign }: Props) {
  if (!recommendations) return null;
  const all = [...recommendations.primary, ...recommendations.secondary];
  const ai = recommendations.with_ai ?? [];
  return (
    <div style={{ background: '#EEF2FF', border: '1px solid #DBEAFE', borderRadius: 8, padding: 12, fontSize: 12, marginBottom: 12 }}>
      <div style={{ color: '#2563EB', marginBottom: 4 }}>
        Recommended for {recommendations.category_name}:{' '}
        <span style={{ color: '#0F172A', fontWeight: 600 }}>{all.join(', ')}</span>
      </div>
      {ai.length > 0 && <div style={{ color: '#7C3AED', marginBottom: 4 }}>With AI: {ai.join(', ')}</div>}
      <div style={{ color: '#475569', marginBottom: 8 }}>{recommendations.notes}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => onApply(recommendations.primary)}
          style={{ padding: '6px 12px', background: '#2563EB', color: 'white', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
        >
          Apply primary recommendations
        </button>
        {onAssign && (
          <button
            type="button"
            onClick={onAssign}
            style={{ padding: '6px 12px', background: 'white', color: '#2563EB', border: '1px solid #DBEAFE', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
          >
            Assign to category
          </button>
        )}
      </div>
    </div>
  );
}
