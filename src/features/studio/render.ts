import { widthAt } from '../../core/studio/stroke';
import type { Drawing, Stroke } from '../../core/studio/types';
import type { View } from '../../core/studio/view';

/** Sets the context to draw in page units for a view, on a canvas sized dpr × CSS px. */
export function applyView(ctx: CanvasRenderingContext2D, view: View, dpr: number) {
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y);
}

function prepare(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

/**
 * Draws the stroke's segments starting at point `from` (incremental drawing:
 * a live stroke only paints what is new). Each segment uses the mean width of
 * its two ends, which follows pressure smoothly at input sampling rates.
 */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, from = 0) {
  const pts = stroke.points;
  if (pts.length === 0) return;
  prepare(ctx, stroke);
  if (pts.length === 1) {
    if (from > 0) return;
    const p = pts[0]!;
    ctx.beginPath();
    ctx.arc(p.x, p.y, widthAt(stroke, p.p) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = Math.max(1, from); i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    ctx.lineWidth = (widthAt(stroke, a.p) + widthAt(stroke, b.p)) / 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** Repaints the whole drawing, clipped to the page. */
export function renderDrawing(
  ctx: CanvasRenderingContext2D,
  drawing: Drawing,
  view: View,
  dpr: number,
  extra?: Stroke,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  applyView(ctx, view, dpr);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, drawing.width, drawing.height);
  ctx.clip();
  for (const stroke of drawing.strokes) drawStroke(ctx, stroke);
  if (extra) drawStroke(ctx, extra);
  ctx.restore();
}

/** Clip used while a live stroke paints incrementally. */
export function clipToPage(ctx: CanvasRenderingContext2D, drawing: Drawing) {
  ctx.beginPath();
  ctx.rect(0, 0, drawing.width, drawing.height);
  ctx.clip();
}
