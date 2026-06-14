import SurfaceCard from '../layout/SurfaceCard';
import Grid12, { GridCol } from '../layout/Grid12';
import DetectionTable from '../DetectionTable';
import DetectionResultSlot, { GoldenReferencePanel } from './DetectionResultSlot';
import type { Detection, Ticket } from '../../types';
import type { ProductRun } from '../../utils/productRuns';
import { llmIncrementalBoxes } from '../../utils/differenceSummary';
import { mergeDetectionBoxes } from '../../utils/selectDetectionBoxes';

interface WireframeBottomRowProps {
  referencePath?: string;
  runs: ProductRun[];
  displayRun?: ProductRun;
  selectedRunId?: number | null;
  onSelectRun: (run: ProductRun) => void;
  detections: Detection[];
  logDetections: Detection[];
  selectedDetectionId?: number | null;
  onSelectDetection: (d: Detection) => void;
  onOpenDetail?: (d: Detection) => void;
  ticketByRunId: Map<number, Ticket>;
  emptyMessage?: string;
  onChangeSetup?: () => void;
}

export default function WireframeBottomRow({
  referencePath,
  runs,
  displayRun,
  selectedRunId,
  onSelectRun,
  detections,
  logDetections,
  selectedDetectionId,
  onSelectDetection,
  onOpenDetail,
  ticketByRunId,
  emptyMessage,
  onChangeSetup,
}: WireframeBottomRowProps) {
  const latest = displayRun ?? runs[0];
  const runBatch = latest
    ? detections.filter((d) => d.inspection_run_id === latest.runId)
    : [];
  const mergedBoxes = latest ? mergeDetectionBoxes(runBatch.length > 0 ? runBatch : [latest.fusion]) : [];
  const regionCount = mergedBoxes.filter((b) => b.color === 'red' && b.w < 9000).length;
  const alignmentParams = latest?.fusion.parameters?.alignment as { alignment_ok?: boolean } | undefined;
  const runMetricsParams = latest?.fusion.parameters?.run_metrics as { alignment_ok?: boolean } | undefined;
  const alignmentOk = Boolean(alignmentParams?.alignment_ok ?? runMetricsParams?.alignment_ok);
  const ruleBatch = runBatch.filter((d) => d.algorithm_id !== 'openai_vision' && d.algorithm_id !== 'gemini_vision');
  const llmBatch = runBatch.filter((d) => ['openai_vision', 'gemini_vision'].includes(d.algorithm_id));
  const ruleBoxes = ruleBatch.flatMap((d) => d.bounding_boxes ?? []).filter((b) => b.color === 'red' && b.w < 9000);
  const llmBoxes = llmBatch.flatMap((d) => d.bounding_boxes ?? []).filter((b) => b.color === 'red' && b.w < 9000);
  const llmExtra = llmIncrementalBoxes(ruleBoxes, llmBoxes);

  return (
    <Grid12 className="inspection-bottom-row" style={{ height: '100%', minHeight: 0 }}>
      <GridCol span={3}>
        <GoldenReferencePanel referencePath={referencePath} boxes={mergedBoxes} regionCount={regionCount} onChangeSetup={onChangeSetup} />
      </GridCol>
      <GridCol span={3}>
        <DetectionResultSlot
          label="Detection 1 · Captured"
          run={latest}
          imageKind="raw"
          selected={selectedRunId === latest?.runId}
          onClick={onSelectRun}
          allDetections={detections}
          boxes={mergedBoxes}
          regionCount={regionCount}
          alignmentOk={alignmentOk}
        />
      </GridCol>
      <GridCol span={3}>
        <SurfaceCard style={{ height: '100%', padding: 0, overflow: 'hidden' }}>
          <DetectionTable
            detections={logDetections}
            selectedId={selectedDetectionId}
            onSelect={onSelectDetection}
            onOpenDetail={onOpenDetail}
            ticketByRunId={ticketByRunId}
            compact
            emptyMessage={emptyMessage}
            showViewButton
          />
        </SurfaceCard>
      </GridCol>
      <GridCol span={3}>
        <DetectionResultSlot
          label="Detection 2 · AI Result"
          run={latest}
          imageKind="llm"
          selected={selectedRunId === latest?.runId}
          onClick={onSelectRun}
          allDetections={detections}
          boxes={llmExtra.length > 0 ? llmExtra : undefined}
        />
      </GridCol>
    </Grid12>
  );
}
