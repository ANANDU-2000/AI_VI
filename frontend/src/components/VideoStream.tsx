import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Loader2 } from 'lucide-react';
import type { BoundingBox, InputMode } from '../types';
import { computeLetterboxLayout, drawBoundingBoxesOnCanvas } from '../utils/bboxOverlay';

import type { CropBox } from '../utils/selectDetectionBoxes';

interface VideoStreamProps {
  inputMode: InputMode;
  onFrame: (imageB64: string) => void | Promise<void>;
  onError?: (message: string) => void;
  onStatsUpdate?: (stats: { fps: number }) => void;
  processing?: boolean;
  latestBoxes?: BoundingBox[];
  cropBox?: CropBox | null;
  showBoxes?: boolean;
}

function Btn({
  onClick,
  icon,
  label,
  primary,
  disabled,
  asLabel,
}: {
  onClick: () => void;
  icon: string;
  label: string;
  primary?: boolean;
  disabled?: boolean;
  asLabel?: boolean;
}) {
  const style: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '6px 12px',
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
    border: `1.5px solid ${primary ? '#2563EB' : '#E2E8F8'}`,
    background: primary ? '#2563EB' : 'white',
    color: primary ? 'white' : '#475569',
    opacity: disabled ? 0.5 : 1,
    pointerEvents: disabled ? 'none' : 'auto',
  };
  if (asLabel) return <span style={style}>{icon} {label}</span>;
  return (
    <button type="button" onClick={onClick} style={style} disabled={disabled}>
      {icon} {label}
    </button>
  );
}

export default function VideoStream({
  inputMode,
  onFrame,
  onError,
  onStatsUpdate,
  processing,
  latestBoxes = [],
  cropBox = null,
  showBoxes = true,
}: VideoStreamProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(null);
  const bboxRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const imgListRef = useRef<string[]>([]);
  const imgIdxRef = useRef(0);
  const imageNaturalSizeRef = useRef({ w: 0, h: 0 });
  const frameTimesRef = useRef<number[]>([]);
  const latestBoxesRef = useRef(latestBoxes);
  const cropBoxRef = useRef(cropBox);

  const [active, setActive] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [imgList, setImgList] = useState<string[]>([]);
  const [imgIdx, setImgIdx] = useState(0);
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    latestBoxesRef.current = latestBoxes;
  }, [latestBoxes]);

  useEffect(() => {
    cropBoxRef.current = cropBox;
  }, [cropBox]);

  const recordFrameStats = useCallback(() => {
    if (!onStatsUpdate) return;
    const now = performance.now();
    frameTimesRef.current = [...frameTimesRef.current, now].slice(-30);
    if (frameTimesRef.current.length < 2) {
      onStatsUpdate({ fps: 0 });
      return;
    }
    const span = frameTimesRef.current[frameTimesRef.current.length - 1] - frameTimesRef.current[0];
    const fps = span > 0 ? ((frameTimesRef.current.length - 1) / span) * 1000 : 0;
    onStatsUpdate({ fps: Math.round(fps * 10) / 10 });
  }, [onStatsUpdate]);

  const getNaturalSize = useCallback(() => {
    if (inputMode === 'image' && preview) {
      return imageNaturalSizeRef.current;
    }
    const vid = videoRef.current;
    return { w: vid?.videoWidth || 0, h: vid?.videoHeight || 0 };
  }, [inputMode, preview]);

  const clearBboxCanvas = useCallback(() => {
    const cvs = bboxRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, cvs.width, cvs.height);
  }, []);

  const renderBoxes = useCallback(
    (boxes: BoundingBox[]) => {
      const cvs = bboxRef.current;
      const container = viewportRef.current;
      if (!cvs || !container) return;

      const displayW = container.clientWidth;
      const displayH = container.clientHeight;
      if (!displayW || !displayH) return;

      const { w: naturalW, h: naturalH } = getNaturalSize();
      cvs.width = displayW;
      cvs.height = displayH;

      const ctx = cvs.getContext('2d');
      if (!ctx) return;

      const layout = computeLetterboxLayout(displayW, displayH, naturalW, naturalH);

      const crop = cropBoxRef.current;
      if (crop && crop.w > 0 && crop.h > 0) {
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.85)';
        ctx.lineWidth = 2;
        const cx = layout.offX + crop.x * layout.scale;
        const cy = layout.offY + crop.y * layout.scale;
        const cw = crop.w * layout.scale;
        const ch = crop.h * layout.scale;
        ctx.strokeRect(cx, cy, cw, ch);
        ctx.setLineDash([]);
      }

      drawBoundingBoxesOnCanvas(ctx, boxes, layout, showBoxes);
    },
    [getNaturalSize, showBoxes]
  );

  useEffect(() => {
    if (active || preview) renderBoxes(latestBoxes);
    else clearBboxCanvas();
  }, [latestBoxes, cropBox, active, preview, renderBoxes, clearBboxCanvas]);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => {
      if (active || preview) renderBoxes(latestBoxesRef.current);
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [active, preview, renderBoxes]);

  const captureFrame = useCallback(async (): Promise<boolean> => {
    const cvs = captureRef.current;
    if (!cvs) return false;

    let dataUrl: string;

    if (inputMode === 'image' && preview) {
      dataUrl = preview;
    } else {
      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) return false;
      const W = vid.videoWidth;
      const H = vid.videoHeight;
      if (!W || !H) return false;
      cvs.width = W;
      cvs.height = H;
      cvs.getContext('2d')!.drawImage(vid, 0, 0);
      dataUrl = cvs.toDataURL('image/jpeg', 0.85);
    }

    setStatus('Inspecting…');
    recordFrameStats();
    try {
      await onFrame(dataUrl);
      setStatus('');
      setErr('');
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Inspection failed';
      setErr(msg);
      onError?.(msg);
      return false;
    }
  }, [inputMode, preview, onFrame, onError, recordFrameStats]);

  const stopLoop = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopLoop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setStatus('');
    clearBboxCanvas();
  }, [stopLoop, clearBboxCanvas]);

  const startCamera = async () => {
    try {
      let s: MediaStream;
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
      } catch {
        s = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      streamRef.current = s;
      setPreview(null);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play();
      }
      setActive(true);
      setErr('');
      setStatus('Camera live');
    } catch {
      setErr('Camera unavailable — check browser permissions');
      onError?.('Camera unavailable');
    }
  };

  const inspectImageAt = useCallback(
    async (url: string, index: number, total: number) => {
      clearBboxCanvas();
      setPreview(url);
      setStatus(total > 1 ? `Image ${index + 1}/${total}` : 'Image loaded');
      try {
        await onFrame(url);
      } catch {
        // handled in onFrame
      }
    },
    [clearBboxCanvas, onFrame]
  );

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErr('');

    if (inputMode === 'image') {
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const url = await new Promise<string>((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(r.result as string);
          r.onerror = () => rej(new Error('Read failed'));
          r.readAsDataURL(files[i]);
        });
        urls.push(url);
      }
      imgListRef.current = urls;
      imgIdxRef.current = 0;
      setImgList(urls);
      setImgIdx(0);

      const img = new Image();
      img.onload = () => {
        imageNaturalSizeRef.current = { w: img.naturalWidth, h: img.naturalHeight };
      };
      img.src = urls[0];

      setActive(true);
      setStatus(`${urls.length} image(s) loaded`);
      recordFrameStats();
      await inspectImageAt(urls[0], 0, urls.length);
      return;
    }

    if (inputMode === 'video') {
      const url = URL.createObjectURL(files[0]);
      const vid = videoRef.current;
      if (!vid) return;
      vid.srcObject = null;
      vid.src = url;
      vid.loop = true;
      vid.muted = true;
      vid.onloadeddata = async () => {
        await vid.play();
        setActive(true);
        setStatus(`Video: ${files[0].name}`);
      };
    }
  };

  const nextImage = async () => {
    if (imgListRef.current.length === 0) return;
    const next = (imgIdxRef.current + 1) % imgListRef.current.length;
    imgIdxRef.current = next;
    setImgIdx(next);
    const url = imgListRef.current[next];
    const img = new Image();
    img.onload = () => {
      imageNaturalSizeRef.current = { w: img.naturalWidth, h: img.naturalHeight };
    };
    img.src = url;
    recordFrameStats();
    await inspectImageAt(url, next, imgListRef.current.length);
  };

  const selectImage = async (index: number) => {
    if (index < 0 || index >= imgListRef.current.length) return;
    imgIdxRef.current = index;
    setImgIdx(index);
    const url = imgListRef.current[index];
    const img = new Image();
    img.onload = () => {
      imageNaturalSizeRef.current = { w: img.naturalWidth, h: img.naturalHeight };
    };
    img.src = url;
    recordFrameStats();
    await inspectImageAt(url, index, imgListRef.current.length);
  };

  useEffect(() => {
    if (!active || inputMode === 'image') return stopLoop;
    timerRef.current = window.setInterval(() => {
      void captureFrame();
    }, 1200);
    return stopLoop;
  }, [active, inputMode, captureFrame, stopLoop]);

  useEffect(() => () => {
    stopLoop();
    stopCamera();
  }, [stopLoop, stopCamera]);

  const showVideo = inputMode !== 'image';
  const showImg = inputMode === 'image' && !!preview;
  const placeholder = !active && !preview;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%', minHeight: 0 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', flexShrink: 0 }}>
        {inputMode === 'camera' &&
          (!active ? (
            <Btn onClick={() => void startCamera()} icon="📷" label="Start Camera" primary disabled={processing} />
          ) : (
            <Btn onClick={stopCamera} icon="⏹" label="Stop" />
          ))}
        {(inputMode === 'video' || inputMode === 'image') && (
          <label style={{ cursor: processing ? 'not-allowed' : 'pointer' }}>
            <Btn
              onClick={() => {}}
              icon="📁"
              label={inputMode === 'video' ? 'Upload Video' : 'Upload Image(s)'}
              primary
              asLabel
              disabled={processing}
            />
            <input
              type="file"
              accept={inputMode === 'video' ? 'video/*' : 'image/*'}
              multiple={inputMode === 'image'}
              disabled={processing}
              style={{ display: 'none' }}
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        )}
        {inputMode === 'video' && active && (
          <Btn onClick={() => void captureFrame()} icon="📸" label="Capture Frame" disabled={processing} />
        )}
        {inputMode === 'image' && imgList.length > 1 && (
          <Btn onClick={() => void nextImage()} icon="→" label={`Next (${imgIdx + 1}/${imgList.length})`} disabled={processing} />
        )}
        {processing && (
          <span style={{ fontSize: 12, color: '#D97706', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: 4 }}>
            <Loader2 size={12} className="animate-spin" /> Inspecting…
          </span>
        )}
        {status && !processing && <span style={{ fontSize: 11, color: '#16A34A' }}>{status}</span>}
      </div>
      {err && <p style={{ fontSize: 12, color: '#DC2626', margin: 0, flexShrink: 0 }}>{err}</p>}

      <div
        ref={viewportRef}
        className="inspect-viewport"
        style={{
          flex: '1 1 280px',
          borderRadius: 12,
          overflow: 'hidden',
          background: '#EFF6FF',
          border: `2px solid ${active ? '#93C5FD' : '#E2E8F8'}`,
          minHeight: 280,
          position: 'relative',
          boxShadow: active ? '0 0 0 3px rgba(37,99,235,0.10)' : 'none',
        }}
      >
        <video
          ref={videoRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: showVideo ? 'block' : 'none',
            background: '#0F172A',
          }}
          muted
          playsInline
        />
        {showImg && (
          <img
            src={preview!}
            alt="Inspection frame"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }}
            onLoad={(e) => {
              const img = e.currentTarget;
              imageNaturalSizeRef.current = { w: img.naturalWidth, h: img.naturalHeight };
              renderBoxes(latestBoxesRef.current);
            }}
          />
        )}
        <canvas
          ref={bboxRef}
          className="bbox-canvas"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }}
        />
        <canvas ref={captureRef} style={{ display: 'none' }} />
        {placeholder && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94A3B8',
            }}
          >
            <span style={{ fontSize: 40 }}>📷</span>
            <p style={{ marginTop: 8, fontSize: 13 }}>
              {inputMode === 'camera' ? 'Click Start Camera' : 'Upload media to inspect'}
            </p>
          </div>
        )}
      </div>

      {inputMode === 'image' && imgList.length > 1 && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2, flexShrink: 0 }}>
          {imgList.map((url, i) => (
            <img
              key={i}
              src={url}
              alt={`${i + 1}`}
              onClick={() => void selectImage(i)}
              style={{
                width: 50,
                height: 38,
                objectFit: 'cover',
                borderRadius: 6,
                cursor: 'pointer',
                flexShrink: 0,
                border: `2.5px solid ${i === imgIdx ? '#2563EB' : '#E2E8F8'}`,
                opacity: i === imgIdx ? 1 : 0.7,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
