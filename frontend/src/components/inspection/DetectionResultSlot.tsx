import { imageUrl } from '../../api/client';
import BboxImageOverlay from './BboxImageOverlay';
import { VerdictBadge } from '../VerdictBadge';
import { theme } from '../../styles/theme';
import type { BoundingBox, Detection } from '../../types';
import type { ProductRun } from '../../utils/productRuns';
import { mergeDetectionBoxes } from '../../utils/selectDetectionBoxes';

export type ResultSlotKind = 'raw' | 'annotated' | 'llm';

interface DetectionResultSlotProps {
  label: string;
  run?: ProductRun;
  imageKind: ResultSlotKind;
  selected?: boolean;
  onClick: (run: ProductRun) => void;
  allDetections?: Detection[];
  boxes?: BoundingBox[];
  regionCount?: number;
  alignmentOk?: boolean;
}

function resolveImagePath(run: ProductRun, kind: ResultSlotKind): string | null {
  if (kind === 'llm') {
    return run.llmAnnotatedImagePath ?? run.annotatedImagePath ?? run.alignedImagePath ?? run.rawImagePath ?? null;
  }
  if (kind === 'annotated') {
    return run.ruleAnnotatedImagePath ?? run.alignedImagePath ?? run.annotatedImagePath ?? run.rawImagePath ?? null;
  }
  return run.alignedImagePath ?? run.ruleAnnotatedImagePath ?? run.rawImagePath ?? null;
}

function resolveBoxes(run: ProductRun, kind: ResultSlotKind, batch: Detection[]): BoundingBox[] {
  if (kind === 'llm') {
    const llm = batch.find((d) => ['openai_vision', 'gemini_vision', 'claude_vision'].includes(d.algorithm_id));
    if (llm?.bounding_boxes?.length) return llm.bounding_boxes;
  }
  if (kind === 'annotated') {
    const rule = batch.find((d) => d.algorithm_id === 'rule_pipeline');
    if (rule?.bounding_boxes?.length) return rule.bounding_boxes;
  }
  return mergeDetectionBoxes([...batch, run.fusion]);
}

export default function DetectionResultSlot({
  label,
  run,
  imageKind,
  selected,
  onClick,
  allDetections = [],
  boxes: boxesOverride,
  regionCount,
  alignmentOk,
}: DetectionResultSlotProps) {
  if (!run) {
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <p style={{ fontSize: 10, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
          {label}
        </p>
        <div
          style={{
            flex: 1,
            background: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#94A3B8',
            fontSize: 11,
            textAlign: 'center',
            padding: 8,
          }}
        >
          {label} — waiting for inspection
        </div>
      </div>
    );
  }

  const path = resolveImagePath(run, imageKind);
  const src = path ? imageUrl(path) : null;
  const batch = allDetections.filter((d) => d.inspection_run_id === run.runId && d.algorithm_id !== 'fusion_final');
  const boxes = boxesOverride ?? resolveBoxes(run, imageKind, batch.length > 0 ? batch : run.batch);

  return (
    <button
      type="button"
      onClick={() => onClick(run)}
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        padding: 0,
        border: selected ? `2px solid ${theme.colors.primary}` : `1px solid ${theme.colors.border}`,
        borderRadius: theme.radius.sm,
        background: selected ? theme.colors.activeBg : theme.colors.card,
        cursor: 'pointer',
        textAlign: 'left',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 6px', flexShrink: 0 }}>
        <span style={{ fontSize: 10, fontWeight: 600, color: theme.colors.textSecondary, textTransform: 'uppercase' }}>
          {label}
          {regionCount != null && regionCount > 0 && (
            <span style={{ marginLeft: 6, color: theme.colors.fail, fontFamily: 'monospace' }}>{regionCount} regions</span>
          )}
          {alignmentOk && (
            <span style={{ marginLeft: 6, color: theme.colors.pass, fontSize: 9, textTransform: 'none' }}>Auto-aligned ✓</span>
          )}
        </span>
        <VerdictBadge verdict={run.verdict} />
      </div>
      <div style={{ flex: 1, minHeight: 60, margin: '0 6px 6px', borderRadius: 4, overflow: 'hidden' }}>
        {src ? (
          <BboxImageOverlay src={src} boxes={boxes} alt={label} />
        ) : (
          <div
            style={{
              height: '100%',
              background: theme.colors.panel,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10,
              color: theme.colors.textMuted,
            }}
          >
            No image
          </div>
        )}
      </div>
    </button>
  );
}

export function GoldenReferencePanel({
  referencePath,
  boxes,
  regionCount,
  onChangeSetup,
}: {
  referencePath?: string;
  boxes: BoundingBox[];
  regionCount?: number;
  onChangeSetup?: () => void;
}) {
  const src = referencePath ? imageUrl(referencePath) : null;

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4, marginBottom: 4, flexShrink: 0 }}>
        <div>
          <h3 style={{ fontSize: 10, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>
            Original / Golden
            {regionCount != null && regionCount > 0 && (
              <span style={{ marginLeft: 6, color: theme.colors.fail, fontFamily: 'monospace', textTransform: 'none' }}>
                {regionCount} regions
              </span>
            )}
          </h3>
          <p style={{ fontSize: 9, color: '#94A3B8', margin: '2px 0 0' }}>Reference image from Step 1</p>
        </div>
        {onChangeSetup && (
          <button
            type="button"
            onClick={onChangeSetup}
            title="Replace reference — new session"
            style={{
              fontSize: 9,
              padding: '3px 6px',
              border: '1px solid #E2E8F0',
              borderRadius: 4,
              background: 'white',
              cursor: 'pointer',
              color: '#475569',
            }}
          >
            Replace
          </button>
        )}
      </div>
      <div
        style={{
          flex: 1,
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
          borderRadius: 6,
          overflow: 'hidden',
          minHeight: 60,
        }}
      >
        {src ? (
          <BboxImageOverlay src={src} boxes={boxes} alt="Golden reference" />
        ) : (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: 12 }}>
            Golden reference
          </div>
        )}
      </div>
    </div>
  );
}
