# CURSOR PROMPT — Detection View Page Redesign
## File: `frontend/src/pages/Detection.tsx` + `frontend/src/components/VideoStream.tsx`
## CRITICAL: bounding box overlay fix + UI redesign + image sequence cycling

---

## PROBLEMS TO FIX

1. Bounding boxes from detection results are NOT being drawn back onto the video element
2. VideoStream component has no visible bbox canvas layered on video
3. Detection 1 panel click doesn't always open drawer
4. Input image update: no way to cycle through multiple images one by one in the frame
5. Original product image needs to show on left panel alongside reference
6. Layout is too dark and vertically too long

---

## VideoStream.tsx — FULL REWRITE WITH BBOX FIX

```tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BoundingBox, InputMode } from '../types';
import { Upload, Camera, Play, Square, ChevronRight } from 'lucide-react';

interface VideoStreamProps {
  inputMode: InputMode;
  onFrame: (imageB64: string) => void | Promise<void>;
  onError?: (message: string) => void;
  processing?: boolean;
  latestBoxes?: BoundingBox[];      // ← NEW: bounding boxes from last detection
}

export default function VideoStream({ inputMode, onFrame, onError, processing, latestBoxes = [] }: VideoStreamProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);   // hidden, for frame capture
  const bboxCanvasRef = useRef<HTMLCanvasElement>(null);      // visible overlay on video
  const streamRef = useRef<MediaStream | null>(null);
  const captureTimerRef = useRef<number | null>(null);
  const imageListRef = useRef<string[]>([]);    // for image sequence mode
  const imageIndexRef = useRef(0);             // current image in sequence

  const [active, setActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageList, setImageList] = useState<string[]>([]);
  const [imageIndex, setImageIndex] = useState(0);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [batchProgress, setBatchProgress] = useState('');

  // ─── DRAW BOUNDING BOXES ON OVERLAY CANVAS ──────────────────────────────
  const drawBoundingBoxes = useCallback((boxes: BoundingBox[]) => {
    const bboxCanvas = bboxCanvasRef.current;
    if (!bboxCanvas) return;

    // For image mode: size canvas to the displayed image
    // For video mode: size canvas to video element display size
    let displayW = 0, displayH = 0, naturalW = 0, naturalH = 0;

    if (inputMode === 'image') {
      // Find the img element or use the bbox canvas parent
      const container = bboxCanvas.parentElement;
      if (!container) return;
      displayW = container.clientWidth;
      displayH = container.clientHeight;
      naturalW = displayW;   // for images we draw at display size
      naturalH = displayH;
    } else {
      const video = videoRef.current;
      if (!video) return;
      displayW = video.clientWidth;
      displayH = video.clientHeight;
      naturalW = video.videoWidth || displayW;
      naturalH = video.videoHeight || displayH;
    }

    bboxCanvas.width = displayW;
    bboxCanvas.height = displayH;

    const scaleX = displayW / naturalW;
    const scaleY = displayH / naturalH;

    const ctx = bboxCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, displayW, displayH);

    for (const box of boxes) {
      const pass = box.color === 'green';
      const strokeColor = pass ? 'rgba(22,163,74,0.9)' : 'rgba(220,38,38,0.9)';
      const fillColor = pass ? 'rgba(22,163,74,0.10)' : 'rgba(220,38,38,0.10)';

      const rx = box.x * scaleX;
      const ry = box.y * scaleY;
      const rw = box.w * scaleX;
      const rh = box.h * scaleY;

      ctx.fillStyle = fillColor;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(rx, ry, rw, rh);

      // Label pill
      const label = box.label || (pass ? '✓ PASS' : '✗ FAIL');
      ctx.font = 'bold 11px Inter, sans-serif';
      const textW = ctx.measureText(label).width;
      const pillH = 18;
      ctx.fillStyle = pass ? 'rgba(22,163,74,0.9)' : 'rgba(220,38,38,0.9)';
      ctx.beginPath();
      ctx.roundRect(rx, ry - pillH - 2, textW + 10, pillH, 4);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.fillText(label, rx + 5, ry - 7);
    }
  }, [inputMode]);

  // Redraw boxes whenever latestBoxes changes
  useEffect(() => {
    if (latestBoxes.length > 0) {
      drawBoundingBoxes(latestBoxes);
    } else {
      // Clear canvas when no boxes
      const c = bboxCanvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        ctx?.clearRect(0, 0, c.width, c.height);
      }
    }
  }, [latestBoxes, drawBoundingBoxes]);

  // ─── FRAME CAPTURE ───────────────────────────────────────────────────────
  const captureFrame = useCallback(async (): Promise<boolean> => {
    const captureCanvas = captureCanvasRef.current;
    if (!captureCanvas) return false;

    let dataUrl: string;

    if (inputMode === 'image' && previewUrl) {
      // For image mode: send the current preview image directly
      dataUrl = previewUrl;
    } else {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return false;
      const w = video.videoWidth, h = video.videoHeight;
      if (!w || !h) return false;
      captureCanvas.width = w;
      captureCanvas.height = h;
      const ctx = captureCanvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0);
      dataUrl = captureCanvas.toDataURL('image/jpeg', 0.85);
    }

    setStatus('Inspecting frame…');
    try {
      await onFrame(dataUrl);
      setStatus('');
      setError('');
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Inspection failed';
      setError(msg);
      onError?.(msg);
      return false;
    }
  }, [inputMode, previewUrl, onFrame, onError]);

  // ─── IMAGE SEQUENCE: advance to next image ───────────────────────────────
  const advanceToNextImage = useCallback(async () => {
    if (imageListRef.current.length === 0) return;
    const nextIdx = (imageIndexRef.current + 1) % imageListRef.current.length;
    imageIndexRef.current = nextIdx;
    setImageIndex(nextIdx);
    const nextDataUrl = imageListRef.current[nextIdx];
    setPreviewUrl(nextDataUrl);
    setStatus(`Image ${nextIdx + 1} / ${imageListRef.current.length}`);
    // Auto-inspect on advance
    try {
      await onFrame(nextDataUrl);
    } catch {}
  }, [onFrame]);

  // ─── CAPTURE LOOP ────────────────────────────────────────────────────────
  const stopLoop = useCallback(() => {
    if (captureTimerRef.current !== null) {
      clearInterval(captureTimerRef.current);
      captureTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!active) return stopLoop;
    if (inputMode === 'camera' || inputMode === 'video') {
      captureTimerRef.current = window.setInterval(() => { void captureFrame(); }, 1000);
    }
    return stopLoop;
  }, [active, inputMode, captureFrame, stopLoop]);

  // ─── CAMERA ──────────────────────────────────────────────────────────────
  const startCamera = async () => {
    try {
      let stream: MediaStream;
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } }); }
      catch { stream = await navigator.mediaDevices.getUserMedia({ video: true }); }
      streamRef.current = stream;
      setPreviewUrl(null);
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setActive(true); setError(''); setStatus('Camera live');
    } catch { onError?.('Camera unavailable'); setError('Camera unavailable'); }
  };

  const stopCamera = useCallback(() => {
    stopLoop();
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false); setPreviewUrl(null); setStatus('');
  }, [stopLoop]);

  // ─── VIDEO FILE ───────────────────────────────────────────────────────────
  const loadVideoFile = (file: File) => new Promise<void>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = videoRef.current;
    if (!video) { reject(new Error('Video element not ready')); return; }
    video.srcObject = null; video.src = url; video.loop = true; video.muted = true;
    video.onloadeddata = async () => {
      try { await video.play(); setActive(true); setError(''); setStatus(`Playing: ${file.name}`); resolve(); }
      catch (e) { reject(e); }
    };
    video.onerror = () => reject(new Error('Could not load video'));
  });

  // ─── FILE HANDLER ─────────────────────────────────────────────────────────
  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');

    if (inputMode === 'image') {
      // Load all images into sequence list
      const loadedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        await new Promise<void>(res => {
          const r = new FileReader();
          r.onload = () => { loadedUrls.push(r.result as string); res(); };
          r.readAsDataURL(files[i]);
        });
      }
      imageListRef.current = loadedUrls;
      imageIndexRef.current = 0;
      setImageList(loadedUrls);
      setImageIndex(0);
      setPreviewUrl(loadedUrls[0]);
      setActive(true);
      setStatus(`Loaded ${loadedUrls.length} image(s) — image 1/${loadedUrls.length}`);
      // Auto-inspect first image
      try { await onFrame(loadedUrls[0]); } catch {}
      return;
    }

    if (inputMode === 'video') {
      try { await loadVideoFile(files[0]); }
      catch (e) { setError(e instanceof Error ? e.message : 'Failed to load video'); }
    }
  };

  useEffect(() => () => { stopLoop(); stopCamera(); }, [stopLoop, stopCamera]);

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%' }}>
      {/* CONTROL BAR */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {inputMode === 'camera' && (
          <>
            <button onClick={startCamera} disabled={processing} style={btnPrimary}>
              <Camera size={14} /> Start Camera
            </button>
            <button onClick={stopCamera} style={btnGhost}>
              <Square size={14} /> Stop
            </button>
          </>
        )}
        {(inputMode === 'video' || inputMode === 'image') && (
          <label style={{ ...btnPrimary, cursor: 'pointer' }}>
            <Upload size={14} /> Upload {inputMode === 'video' ? 'Video' : 'Image(s)'}
            <input type="file" accept={inputMode === 'video' ? 'video/*' : 'image/*'}
              multiple={inputMode === 'image'} disabled={processing}
              style={{ display: 'none' }}
              onChange={e => { void handleFiles(e.target.files); e.target.value = ''; }} />
          </label>
        )}
        {inputMode === 'image' && imageList.length > 1 && (
          <button onClick={advanceToNextImage} disabled={processing} style={btnBlue}>
            <ChevronRight size={14} /> Next Image ({imageIndex + 1}/{imageList.length})
          </button>
        )}
        {inputMode === 'video' && active && (
          <button onClick={() => void captureFrame()} disabled={processing} style={btnBlue}>
            <Play size={14} /> Capture Frame
          </button>
        )}
        {processing && (
          <span style={{ fontSize: 12, color: '#D97706', fontFamily: 'monospace' }}>
            ⏳ Processing…
          </span>
        )}
      </div>

      {/* STATUS / ERROR */}
      {error && <p style={{ fontSize: 12, color: '#DC2626', margin: 0 }}>{error}</p>}
      {status && !error && <p style={{ fontSize: 12, color: '#16A34A', margin: 0 }}>{status}</p>}
      {batchProgress && <p style={{ fontSize: 12, color: '#D97706', margin: 0 }}>{batchProgress}</p>}

      {/* VIDEO + BBOX OVERLAY CONTAINER */}
      <div style={{
        flex: 1, position: 'relative', minHeight: 200,
        background: '#EEF2FF', border: '2px solid #DBEAFE',
        borderRadius: 12, overflow: 'hidden'
      }}>
        {/* Image preview (image mode) */}
        {inputMode === 'image' && previewUrl && (
          <img src={previewUrl} alt="Inspection frame"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
        )}
        {/* Video element (camera / video mode) */}
        <video ref={videoRef}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain',
                   display: inputMode === 'image' ? 'none' : 'block' }}
          muted playsInline />
        {/* BOUNDING BOX OVERLAY — always on top */}
        <canvas ref={bboxCanvasRef}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%',
                   pointerEvents: 'none', zIndex: 10 }} />
        {/* Hidden capture canvas */}
        <canvas ref={captureCanvasRef} style={{ display: 'none' }} />
        {/* Placeholder when inactive */}
        {!active && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            background: 'rgba(238,242,255,0.9)', color: '#94A3B8'
          }}>
            <Camera size={36} strokeWidth={1} />
            <p style={{ marginTop: 8, fontSize: 13 }}>
              {inputMode === 'camera' ? 'Click Start Camera to begin' : 'Upload media to inspect'}
            </p>
          </div>
        )}
      </div>

      {/* IMAGE STRIP (when multiple images loaded) */}
      {inputMode === 'image' && imageList.length > 1 && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '4px 0' }}>
          {imageList.map((url, i) => (
            <img key={i} src={url} alt={`img ${i+1}`}
              onClick={async () => {
                imageIndexRef.current = i; setImageIndex(i); setPreviewUrl(url);
                try { await onFrame(url); } catch {}
              }}
              style={{
                width: 52, height: 40, objectFit: 'cover', borderRadius: 6, cursor: 'pointer',
                border: i === imageIndex ? '2px solid #2563EB' : '2px solid #DBEAFE',
                flexShrink: 0
              }} />
          ))}
        </div>
      )}
    </div>
  );
}

const btnPrimary = { display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px',
  background: '#2563EB', color: 'white', border: 'none', borderRadius: 8, fontSize: 12,
  cursor: 'pointer', fontWeight: 500 };
const btnGhost = { ...btnPrimary, background: 'white', color: '#475569',
  border: '1px solid #DBEAFE' };
const btnBlue = { ...btnPrimary, background: '#EEF2FF', color: '#2563EB',
  border: '1px solid #93C5FD' };
```

---

## Detection.tsx — LAYOUT CHANGES

Pass `latestBoxes` to VideoStream:

```tsx
// In Detection.tsx — update VideoStream usage:
<VideoStream
  inputMode={session.input_mode as InputMode}
  onFrame={handleFrame}
  onError={setInspectError}
  processing={inspecting}
  latestBoxes={selectedDetection?.bounding_boxes ?? []}  // ← ADDED
/>
```

Layout redesign — replace all `bg-zinc-*` with white/blue:

```tsx
// Top stat mini-bar:
<div style={{ display: 'flex', gap: 12, padding: '8px 16px', background: 'white',
              border: '1px solid #DBEAFE', borderRadius: 12, marginBottom: 12 }}>
  <StatPill label="PASS" value={metrics?.passed ?? 0} color="#16A34A" />
  <StatPill label="FAIL" value={metrics?.failed ?? 0} color="#DC2626" />
  <StatPill label="TICKETS" value={metrics?.ticket_count ?? 0} color="#D97706" />
  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
    <div style={{ width: 8, height: 8, borderRadius: '50%',
                  background: connected ? '#16A34A' : '#DC2626',
                  animation: connected ? 'pulse 2s infinite' : 'none' }} />
    <span style={{ fontSize: 11, color: connected ? '#16A34A' : '#DC2626' }}>
      {connected ? 'LIVE' : 'OFFLINE'}
    </span>
  </div>
</div>

// 4-column bottom grid: all panels use white card style
// [Original Image] [Detection 1 raw] [Table] [Detection 2 annotated]
// Each: background: white, border: 1px solid #DBEAFE, borderRadius: 12, padding: 12
```

---

## DetectionTable.tsx — REDESIGN

Replace dark rows with white/blue table:

```tsx
// Table card:
<div style={{ background: 'white', border: '1px solid #DBEAFE', borderRadius: 12, overflow: 'hidden' }}>
  <div style={{ padding: '10px 14px', borderBottom: '1px solid #DBEAFE',
                fontSize: 11, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
    Detection Log
  </div>
  <div style={{ overflowY: 'auto', maxHeight: 320 }}>
    {detections.map(d => (
      <div key={d.id}
           onClick={() => onSelect(d)}
           style={{
             display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px',
             borderBottom: '1px solid #F1F5F9',
             borderLeft: `3px solid ${d.verdict==='PASS' ? '#16A34A' : d.verdict==='FAIL' ? '#DC2626' : '#D97706'}`,
             cursor: 'pointer', background: selectedId === d.id ? '#EEF2FF' : 'white',
           }}>
        {/* thumbnail */}
        {d.raw_image_path && (
          <img src={imageUrl(d.raw_image_path)} style={{ width: 36, height: 28, objectFit: 'cover', borderRadius: 4 }} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <VerdictBadge verdict={d.verdict} />
            <span style={{ fontSize: 11, color: '#475569', fontFamily: 'monospace' }}>
              {d.algorithm_id}
            </span>
          </div>
          <div style={{ fontSize: 10, color: '#94A3B8' }}>
            {new Date(d.created_at).toLocaleTimeString()} · {(d.confidence*100).toFixed(0)}%
          </div>
        </div>
      </div>
    ))}
  </div>
</div>
```

---

## DetailDrawer — REDESIGN

```tsx
// Replace dark drawer with white panel sliding in from right:
<div style={{
  position: 'fixed', inset: '0 0 0 auto', width: 360,
  background: 'white', borderLeft: '1px solid #DBEAFE',
  boxShadow: '-4px 0 20px rgba(37,99,235,0.08)',
  zIndex: 50, overflowY: 'auto', padding: 20
}}>
  {/* Side by side images */}
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
    <div><p style={labelStyle}>Original</p><img src={rawUrl} style={thumbStyle} /></div>
    <div><p style={labelStyle}>Detected</p><img src={annotUrl} style={thumbStyle} /></div>
  </div>
  
  {/* Verdict badge large */}
  <VerdictBadge verdict={detection.verdict} large />
  
  {/* Parameters table */}
  <table style={{ width: '100%', fontSize: 12, marginTop: 12 }}>
    {Object.entries(detection.parameters ?? {}).map(([k, v]) => (
      <tr key={k} style={{ borderBottom: '1px solid #F1F5F9' }}>
        <td style={{ color: '#475569', padding: '4px 0', width: '45%' }}>{k}</td>
        <td style={{ fontFamily: 'monospace', padding: '4px 0' }}>{String(v)}</td>
      </tr>
    ))}
  </table>
  
  {/* View ticket button if FAIL */}
  {detection.verdict === 'FAIL' && (
    <Link to="/tickets" style={{ display: 'block', marginTop: 16, textAlign: 'center',
      background: '#EEF2FF', color: '#2563EB', padding: '10px', borderRadius: 8,
      textDecoration: 'none', fontWeight: 600, fontSize: 13 }}>
      View Ticket →
    </Link>
  )}
</div>
```
