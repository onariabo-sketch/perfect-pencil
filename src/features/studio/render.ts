import { circleThrough, inset, nodeShapes, type Cut, type Layer0, type PanelShape, type ReadingDirection } from '../../core/studio/panels';
import { widthAt } from '../../core/studio/stroke';
import { activeLayer } from '../../core/studio/layers';
import type { Drawing, Layer, Stroke } from '../../core/studio/types';
import type { Vec, View } from '../../core/studio/view';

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

/** Clipping shape of every Layer 0 node (panels and splits), cached per layer. */
const clipCache = new WeakMap<Layer0, Map<string, Vec[]>>();

function clipShapes(drawing: Drawing): Map<string, Vec[]> | null {
  const layer = drawing.layer0;
  if (!layer) return null;
  let shapes = clipCache.get(layer);
  if (!shapes) {
    shapes = new Map();
    // Strokes stop at the inner edge of the border line, so they never paint over it.
    for (const [id, poly] of nodeShapes(layer, drawing)) shapes.set(id, inset(poly, layer.gutter / 2 + PANEL_BORDER / 2));
    clipCache.set(layer, shapes);
  }
  return shapes;
}

/** Where a stroke may paint: its panel, or the page when it has none (or the panel is gone). */
export function clipStroke(ctx: CanvasRenderingContext2D, drawing: Drawing, stroke: Stroke) {
  const poly = stroke.panelId ? clipShapes(drawing)?.get(stroke.panelId) : undefined;
  ctx.beginPath();
  if (poly) tracePoly(ctx, poly);
  else ctx.rect(0, 0, drawing.width, drawing.height);
  ctx.clip();
}

function tracePoly(ctx: CanvasRenderingContext2D, poly: Vec[]) {
  if (poly.length === 0) return;
  ctx.moveTo(poly[0]!.x, poly[0]!.y);
  for (const p of poly.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
}

export interface PanelOverlay {
  panels: PanelShape[];
  /** Capa Cero is active: numbers, labels, cut handles and the selection show. */
  editing: boolean;
  selected: string | null;
  cuts: Cut[];
  /** Scene label per panel id. */
  labels: Map<string, string>;
  direction: ReadingDirection;
  margin: number;
}

export const PANEL_BORDER = 6;
const ACCENT = '#2e86de';
export const HANDLE_RADIUS_PX = 9;

function drawPanels(ctx: CanvasRenderingContext2D, drawing: Drawing, o: PanelOverlay, scale: number) {
  ctx.globalCompositeOperation = 'source-over';
  const px = 1 / scale;
  if (o.editing && o.panels.length === 0) {
    ctx.setLineDash([8 * px, 6 * px]);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.5 * px;
    ctx.strokeRect(o.margin, o.margin, drawing.width - 2 * o.margin, drawing.height - 2 * o.margin);
    ctx.setLineDash([]);
  }
  for (const p of o.panels) {
    if (p.inner.length < 3) continue;
    ctx.beginPath();
    tracePoly(ctx, p.inner);
    if (o.editing && p.id === o.selected) {
      ctx.fillStyle = 'rgba(46, 134, 222, 0.12)';
      ctx.fill();
    }
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = '#16161a';
    ctx.lineWidth = PANEL_BORDER;
    ctx.stroke();
    if (o.editing && p.id === o.selected) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 3 * px;
      ctx.stroke();
    }
  }
  if (!o.editing) return;

  // Cut guides and their handles.
  ctx.setLineDash([6 * px, 5 * px]);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 1.5 * px;
  for (const c of o.cuts) {
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    const circle = c.kind === 'arc' ? circleThrough(c.a, c.m, c.b) : null;
    if (circle && c.kind === 'arc') {
      const ang = (p: Vec) => Math.atan2(p.y - circle.c.y, p.x - circle.c.x);
      const t0 = ang(c.a);
      const sweepTo = (p: Vec) => (((ang(p) - t0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      // Counter-clockwise from a to b passes through m only if m comes first.
      const anticlockwise = sweepTo(c.m) > sweepTo(c.b);
      ctx.arc(circle.c.x, circle.c.y, circle.r, t0, ang(c.b), anticlockwise);
    } else ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const c of o.cuts) {
    for (const h of c.kind === 'arc' ? [c.a, c.m, c.b] : [c.a, c.b]) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, HANDLE_RADIUS_PX * px, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.5 * px;
      ctx.stroke();
    }
  }

  // Reading number (and scene) in the corner where reading starts.
  ctx.textBaseline = 'middle';
  for (const p of o.panels) {
    if (p.inner.length < 3) continue;
    const xs = p.inner.map((v) => v.x);
    const top = Math.min(...p.inner.map((v) => v.y));
    const r = 14 * px;
    const pad = 10 * px;
    const x = o.direction === 'rtl' ? Math.max(...xs) - pad - r : Math.min(...xs) + pad + r;
    const y = top + pad + r;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = p.id === o.selected ? ACCENT : '#16161a';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `600 ${15 * px}px system-ui, sans-serif`;
    ctx.fillText(String(p.number), x, y + px);
    const label = o.labels.get(p.id);
    if (label) {
      ctx.font = `${13 * px}px system-ui, sans-serif`;
      ctx.textAlign = o.direction === 'rtl' ? 'right' : 'left';
      const lx = o.direction === 'rtl' ? x - r - 6 * px : x + r + 6 * px;
      const w = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(o.direction === 'rtl' ? lx - w - 4 * px : lx - 4 * px, y - 10 * px, w + 8 * px, 20 * px);
      ctx.fillStyle = '#16161a';
      ctx.fillText(label, lx, y + px);
    }
  }
}

/** Clears a canvas and paints one layer's strokes (plus a live one) clipped to the page and their panels. */
function paintLayer(ctx: CanvasRenderingContext2D, drawing: Drawing, strokes: readonly Stroke[], view: View, dpr: number) {
  clearCanvas(ctx);
  applyView(ctx, view, dpr);
  ctx.save();
  clipToPage(ctx, drawing);
  for (const stroke of strokes) {
    if (!stroke.panelId) {
      drawStroke(ctx, stroke);
      continue;
    }
    ctx.save();
    clipStroke(ctx, drawing, stroke);
    drawStroke(ctx, stroke);
    ctx.restore();
  }
  ctx.restore();
}

function clearCanvas(ctx: CanvasRenderingContext2D) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

function context(): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  return ctx;
}

/**
 * The page as three off-screen images: the visible layers below the active
 * one, the active layer alone, and everything above it (other layers, then the
 * Capa Cero borders). A live stroke only repaints the active image, and each
 * frame just stacks the three, so the eraser never reaches other layers and
 * stroke latency doesn't grow with the number of layers.
 */
export class LayerStack {
  private below = context();
  private active = context();
  private above = context();
  private hasBelow = false;
  private hasAbove = false;
  private activeShown = true;
  private activeOpacity = 1;

  resize(width: number, height: number) {
    for (const ctx of [this.below, this.active, this.above]) {
      ctx.canvas.width = width;
      ctx.canvas.height = height;
    }
  }

  /** Repaints every image from the drawing; `extra` is a live stroke on the active layer. */
  rebuild(drawing: Drawing, view: View, dpr: number, overlay?: PanelOverlay, extra?: Stroke) {
    const current = activeLayer(drawing);
    const at = drawing.layers.indexOf(current);
    // The active image doubles as scratch space while the other two are built.
    const merge = (into: CanvasRenderingContext2D, layers: readonly Layer[]) => {
      clearCanvas(into);
      let any = false;
      for (const layer of layers) {
        if (!layer.visible || layer.opacity === 0 || layer.strokes.length === 0) continue;
        paintLayer(this.active, drawing, layer.strokes, view, dpr);
        into.globalAlpha = layer.opacity;
        into.drawImage(this.active.canvas, 0, 0);
        into.globalAlpha = 1;
        any = true;
      }
      return any;
    };
    this.hasBelow = merge(this.below, drawing.layers.slice(0, at));
    this.hasAbove = merge(this.above, drawing.layers.slice(at + 1));
    if (overlay) {
      applyView(this.above, view, dpr);
      this.above.save();
      clipToPage(this.above, drawing);
      drawPanels(this.above, drawing, overlay, view.scale);
      this.above.restore();
      this.hasAbove = true;
    }
    paintLayer(this.active, drawing, extra ? [...current.strokes, extra] : current.strokes, view, dpr);
    this.activeShown = current.visible;
    this.activeOpacity = current.opacity;
  }

  /** Paints the new part of a live stroke (from point `from`) on the active image. */
  paintLive(drawing: Drawing, view: View, dpr: number, stroke: Stroke, from: number) {
    const ctx = this.active;
    ctx.save();
    applyView(ctx, view, dpr);
    clipStroke(ctx, drawing, stroke);
    drawStroke(ctx, stroke, from);
    ctx.restore();
  }

  /** Stacks the three images on the visible canvas. */
  compose(ctx: CanvasRenderingContext2D) {
    clearCanvas(ctx);
    if (this.hasBelow) ctx.drawImage(this.below.canvas, 0, 0);
    if (this.activeShown && this.activeOpacity > 0) {
      ctx.globalAlpha = this.activeOpacity;
      ctx.drawImage(this.active.canvas, 0, 0);
      ctx.globalAlpha = 1;
    }
    if (this.hasAbove) ctx.drawImage(this.above.canvas, 0, 0);
  }
}

/**
 * True when `next` is `prev` plus `stroke` at the end of the active layer and
 * nothing else changed: the live stroke is already on screen, no repaint needed.
 */
export function onlyAddedStroke(prev: Drawing, next: Drawing, stroke: Stroke): boolean {
  if (prev.layer0 !== next.layer0 || prev.activeLayerId !== next.activeLayerId) return false;
  if (prev.layers.length !== next.layers.length) return false;
  return next.layers.every((b, i) => {
    const a = prev.layers[i]!;
    if (a === b) return true;
    const n = a.strokes.length;
    return (
      b.id === next.activeLayerId &&
      a.id === b.id &&
      a.visible === b.visible &&
      a.opacity === b.opacity &&
      b.strokes.length === n + 1 &&
      b.strokes[n] === stroke &&
      (n === 0 || b.strokes[n - 1] === a.strokes[n - 1])
    );
  });
}

/** Clip used while a live stroke paints incrementally. */
export function clipToPage(ctx: CanvasRenderingContext2D, drawing: Drawing) {
  ctx.beginPath();
  ctx.rect(0, 0, drawing.width, drawing.height);
  ctx.clip();
}
