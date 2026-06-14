import DetectionPanel from '../DetectionPanel';
import Grid12, { GridCol } from '../layout/Grid12';
import type { BoundingBox } from '../../types';

interface ImageComparisonRowProps {
  referencePath?: string;
  capturedPath?: string;
  annotatedPath?: string;
  boundingBoxes?: BoundingBox[];
  diffPath?: string;
  heatmapPath?: string;
}

export default function ImageComparisonRow({
  referencePath,
  capturedPath,
  annotatedPath,
  boundingBoxes = [],
  diffPath,
  heatmapPath,
}: ImageComparisonRowProps) {
  return (
    <Grid12 className="inspection-compare-row" style={{ height: '100%' }}>
      <GridCol span={3}>
        <DetectionPanel title="Reference" imagePath={referencePath} placeholder="Golden reference" />
      </GridCol>
      <GridCol span={3}>
        <DetectionPanel title="Captured" imagePath={capturedPath} placeholder="Latest capture" />
      </GridCol>
      <GridCol span={3}>
        <DetectionPanel
          title="Detected"
          imagePath={annotatedPath}
          placeholder="Annotated result"
          boundingBoxes={boundingBoxes}
          overlayMode={boundingBoxes.length > 0}
        />
      </GridCol>
      <GridCol span={3}>
        <div style={{ display: 'grid', gridTemplateRows: '1fr 1fr', gap: 8, height: '100%', minHeight: 0 }}>
          <DetectionPanel title="Difference" imagePath={diffPath} placeholder="Diff map" />
          <DetectionPanel title="Heatmap" imagePath={heatmapPath} placeholder="Heatmap" />
        </div>
      </GridCol>
    </Grid12>
  );
}
