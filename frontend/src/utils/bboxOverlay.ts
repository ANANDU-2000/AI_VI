import type { BoundingBox } from '../types';

export interface LetterboxLayout {
  displayW: number;
  displayH: number;
  scale: number;
  offX: number;
  offY: number;
}

export function computeLetterboxLayout(displayW: number, displayH: number, naturalW: number, naturalH: number): LetterboxLayout {
  const safeNatW = naturalW || displayW || 1;
  const safeNatH = naturalH || displayH || 1;
  const scale = Math.min(displayW / safeNatW, displayH / safeNatH);
  const offX = (displayW - safeNatW * scale) / 2;
  const offY = (displayH - safeNatH * scale) / 2;
  return { displayW, displayH, scale, offX, offY };
}

export function drawBoundingBoxesOnCanvas(
  ctx: CanvasRenderingContext2D,
  boxes: BoundingBox[],
  layout: LetterboxLayout,
  showBoxes = true
) {
  const { displayW, displayH, scale, offX, offY } = layout;
  ctx.clearRect(0, 0, displayW, displayH);
  if (!showBoxes || boxes.length === 0) return;

  for (const box of boxes) {
    const pass = box.color === 'green';
    const stroke = pass ? 'rgba(22,163,74,0.92)' : 'rgba(220,38,38,0.92)';
    const fill = pass ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)';
    const labelBg = pass ? 'rgba(22,163,74,0.88)' : 'rgba(220,38,38,0.88)';

    const rx = offX + box.x * scale;
    const ry = offY + box.y * scale;
    const rw = box.w * scale;
    const rh = box.h * scale;

    ctx.fillStyle = fill;
    ctx.fillRect(rx, ry, rw, rh);

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    const cs = Math.min(16, rw * 0.2, rh * 0.2);
    ctx.beginPath();
    ctx.moveTo(rx + cs, ry);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx, ry + cs);
    ctx.moveTo(rx + rw - cs, ry);
    ctx.lineTo(rx + rw, ry);
    ctx.lineTo(rx + rw, ry + cs);
    ctx.moveTo(rx, ry + rh - cs);
    ctx.lineTo(rx, ry + rh);
    ctx.lineTo(rx + cs, ry + rh);
    ctx.moveTo(rx + rw - cs, ry + rh);
    ctx.lineTo(rx + rw, ry + rh);
    ctx.lineTo(rx + rw, ry + rh - cs);
    ctx.stroke();

    const label = box.label || (pass ? '✓ PASS' : '✗ FAIL');
    ctx.font = 'bold 11px Inter, sans-serif';
    const tw = ctx.measureText(label).width;
    const pH = 18;
    const pW = tw + 12;
    const pX = rx;
    const pY = Math.max(0, ry - pH - 4);

    ctx.fillStyle = labelBg;
    ctx.beginPath();
    ctx.roundRect(pX, pY, pW, pH, 5);
    ctx.fill();
    ctx.fillStyle = 'white';
    ctx.fillText(label, pX + 6, pY + pH - 5);
  }
}
