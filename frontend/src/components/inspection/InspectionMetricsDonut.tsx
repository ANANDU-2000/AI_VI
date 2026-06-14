import { Link } from 'react-router-dom';
import SurfaceCard from '../layout/SurfaceCard';
import { theme } from '../../styles/theme';
import type { SessionMetrics } from '../../types';
import type { ComparisonSummary } from '../../utils/differenceSummary';

interface InspectionMetricsDonutProps {
  metrics: SessionMetrics | null;
  fps?: number;
  comparisonSummary?: ComparisonSummary | null;
  ticketLink?: boolean;
}

export default function InspectionMetricsDonut({
  metrics,
  fps = 0,
  comparisonSummary,
  ticketLink = true,
}: InspectionMetricsDonutProps) {
  const total = metrics?.total ?? 0;
  const passed = metrics?.passed ?? 0;
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(1) : '—';
  const openTickets = metrics?.tickets_to_review ?? metrics?.ticket_count ?? 0;
  const avgMs = metrics?.avg_processing_ms != null ? `${Math.round(metrics.avg_processing_ms)}ms` : '—';

  const passPct = total > 0 ? (passed / total) * 100 : 0;
  const failPct = total > 0 ? ((metrics?.failed ?? 0) / total) * 100 : 0;

  const diffRegions = comparisonSummary?.merged_unique_count ?? 0;
  const ruleFound = comparisonSummary?.rule_region_count ?? 0;
  const llmExtra = comparisonSummary?.llm_extra_count ?? 0;

  return (
    <SurfaceCard style={{ flexShrink: 0 }} padding={10}>
      <p style={{ fontSize: 12, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 8 }}>
        Metrics
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              background: `conic-gradient(${theme.colors.primary} 0 ${passPct}%, ${theme.colors.panel} ${passPct}% 100%)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                background: theme.colors.card,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 9,
                fontWeight: 700,
                fontFamily: 'monospace',
                color: theme.colors.primary,
              }}
            >
              {typeof passRate === 'string' && passRate !== '—' ? passRate : '—'}
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 10, color: theme.colors.textMuted }}>Pass Rate</div>
            <div style={{ fontSize: 16, fontWeight: 600, fontFamily: 'monospace', color: theme.colors.text }}>{passRate}</div>
          </div>
        </div>

        {comparisonSummary && diffRegions > 0 && (
          <div
            style={{
              padding: 8,
              borderRadius: 8,
              background: theme.colors.failBg,
              border: `1px solid ${theme.colors.fail}`,
              fontSize: 10,
            }}
          >
            <div style={{ fontWeight: 700, color: theme.colors.fail, fontFamily: 'monospace' }}>{diffRegions} diff regions</div>
            <div style={{ marginTop: 4, color: theme.colors.textSecondary }}>
              Rule {ruleFound} · LLM +{llmExtra}
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 10 }}>
          {[
            ['Passed', metrics?.passed ?? 0],
            ['Failed', metrics?.failed ?? 0],
            ['Diff regions', diffRegions],
            ['Rule found', ruleFound],
            ['LLM extra', llmExtra > 0 ? `+${llmExtra}` : '0'],
            ['Avg Time', avgMs],
          ].map(([label, val]) => (
            <div key={String(label)}>
              <div style={{ color: theme.colors.textMuted, marginBottom: 2 }}>{label}</div>
              <div
                style={{
                  fontWeight: 600,
                  fontFamily: 'monospace',
                  color: label === 'LLM extra' && llmExtra > 0 ? '#7C3AED' : theme.colors.text,
                }}
              >
                {val}
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 10 }}>
          <span style={{ color: theme.colors.textMuted }}>Open tickets: </span>
          {ticketLink && openTickets > 0 ? (
            <Link to="/tickets" style={{ fontWeight: 600, color: theme.colors.warning, fontFamily: 'monospace' }}>
              {openTickets}
            </Link>
          ) : (
            <span style={{ fontWeight: 600, fontFamily: 'monospace' }}>{openTickets}</span>
          )}
        </div>

        {fps > 0 && (
          <div style={{ fontSize: 11, color: theme.colors.textSecondary, fontFamily: 'monospace' }}>
            Live: {fps} FPS
          </div>
        )}
        {total > 0 && failPct > 0 && (
          <div style={{ fontSize: 10, color: theme.colors.textMuted }}>
            Failed {failPct.toFixed(0)}% of {total} runs
          </div>
        )}
      </div>
    </SurfaceCard>
  );
}
