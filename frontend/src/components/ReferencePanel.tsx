import { imageUrl } from '../api/client';

interface ReferencePanelProps {
  goldenPath: string;
  extraReferences: string[];
}

export default function ReferencePanel({ goldenPath, extraReferences }: ReferencePanelProps) {
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <h3 style={{ fontSize: 11, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
        Original / Reference
      </h3>
      <div style={{ flex: 1, overflow: 'auto' }}>
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 10, color: '#94A3B8', marginBottom: 4 }}>Golden Master</div>
          <img
            src={imageUrl(goldenPath)}
            alt="Golden reference"
            style={{ width: '100%', borderRadius: 8, border: '2px solid #BBF7D0' }}
          />
        </div>
        {extraReferences.map((ref, i) => (
          <div key={i} style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 10, color: '#94A3B8', marginBottom: 4 }}>Reference {i + 2}</div>
            <img src={ref} alt={`Reference ${i + 2}`} style={{ width: '100%', borderRadius: 8, border: '1px solid #DBEAFE' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
