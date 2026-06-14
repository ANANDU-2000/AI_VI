import DetectionPanel from '../DetectionPanel';
import Grid12, { GridCol } from '../layout/Grid12';
import ProductDetectionCard from './ProductDetectionCard';
import type { ProductRun } from '../../utils/productRuns';

interface ProductCardRowProps {
  referencePath?: string;
  runs: ProductRun[];
  selectedRunId?: number | null;
  onSelectRun: (run: ProductRun) => void;
}

export default function ProductCardRow({ referencePath, runs, selectedRunId, onSelectRun }: ProductCardRowProps) {
  return (
    <Grid12 className="inspection-product-row" style={{ height: '100%' }}>
      <GridCol span={3}>
        <DetectionPanel title="Reference / Golden" imagePath={referencePath} placeholder="Golden reference" />
      </GridCol>
      <GridCol span={9}>
        <div style={{ display: 'flex', gap: 10, height: '100%', overflowX: 'auto', alignItems: 'stretch', paddingBottom: 2 }}>
          {runs.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: 13 }}>
              Detected products will appear here automatically
            </div>
          ) : (
            runs.map((run) => (
              <ProductDetectionCard
                key={run.runId}
                run={run}
                selected={selectedRunId === run.runId}
                onClick={onSelectRun}
              />
            ))
          )}
        </div>
      </GridCol>
    </Grid12>
  );
}
