import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Upload, CheckCircle } from 'lucide-react';

interface DropZoneProps {
  label: string;
  sublabel?: string;
  accept: string;
  multiple?: boolean;
  file?: File | null;
  previewUrl?: string | null;
  onChange: (files: FileList) => void;
  icon?: ReactNode;
  style?: CSSProperties;
  compact?: boolean;
}

export default function DropZone({
  label,
  sublabel,
  accept,
  multiple,
  file,
  previewUrl,
  onChange,
  icon,
  style,
  compact,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hasFile = !!file;
  const showPreview = hasFile && previewUrl;

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length > 0) onChange(e.dataTransfer.files);
      }}
      style={{
        border: `1.5px dashed ${hasFile ? '#16A34A' : dragging ? '#2563EB' : '#93C5FD'}`,
        background: hasFile && !showPreview ? '#F0FDF4' : dragging ? '#EEF2FF' : '#F8FAFF',
        borderRadius: compact ? 10 : 14,
        padding: showPreview ? 0 : compact ? '16px 12px' : '28px 20px',
        textAlign: 'center',
        cursor: 'pointer',
        transition: 'all 0.2s',
        userSelect: 'none',
        overflow: 'hidden',
        position: 'relative',
        ...style,
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files?.length) onChange(e.target.files);
          e.target.value = '';
        }}
      />

      {showPreview ? (
        <>
          <img
            src={previewUrl!}
            alt={file!.name}
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', background: '#F8FAFC' }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              padding: '6px 8px',
              background: 'linear-gradient(transparent, rgba(15,23,42,0.75))',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <CheckCircle size={14} color="#16A34A" />
            <span
              style={{
                fontSize: 10,
                fontWeight: 600,
                color: 'white',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {file!.name} · click to replace
            </span>
          </div>
        </>
      ) : hasFile ? (
        <>
          <CheckCircle size={compact ? 24 : 32} color="#16A34A" style={{ margin: '0 auto 8px' }} />
          <p style={{ fontSize: compact ? 12 : 13, fontWeight: 600, color: '#16A34A' }}>{file!.name}</p>
          <p style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>Click to replace</p>
        </>
      ) : (
        <>
          {icon ?? <Upload size={compact ? 24 : 32} color="#93C5FD" style={{ margin: '0 auto 8px' }} />}
          <p style={{ fontSize: compact ? 12 : 13, fontWeight: 600, color: '#0F172A', marginTop: compact ? 4 : 8 }}>{label}</p>
          {sublabel && <p style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>{sublabel}</p>}
          <p style={{ fontSize: 11, color: '#93C5FD', marginTop: 6 }}>
            {dragging ? 'Drop here' : 'Click or drag & drop'}
          </p>
        </>
      )}
    </div>
  );
}
