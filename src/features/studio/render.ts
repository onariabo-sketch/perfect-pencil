import { circleThrough, inset, nodeShapes, type Cut, type Layer0, type PanelShape, type ReadingDirection } from '../../core/studio/panels';
import { hasGrain, outlineOf, paintStyle, stampsOf, strokeAlpha } from '../../core/studio/brushes';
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
 * Draws a stroke. Round strokes, the eraser and the airbrush can be drawn
 * incrementally: `from` skips the points already painted, so a live stroke
 * only paints what is new. Outline brushes (ink, pencil, marker) always draw
 * whole; `live` marks a stroke still being drawn (its end is not tapered yet).
 */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, from = 0, live = false) {
  const pts = stroke.points;
  if (pts.length === 0) return;
  prepare(ctx, stroke);
  const style = paintStyle(stroke);
  if (style === 'outline') return drawOutline(ctx, stroke, live);
  if (style === 'stamps') return drawStamps(ctx, stroke, from);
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

/** Fills the stroke's outline once (no darker spots where it overlaps itself), smoothed with curves. */
function drawOutline(ctx: CanvasRenderingContext2D, stroke: Stroke, live: boolean) {
  const poly = outlineOf(stroke, !live);
  if (poly.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(poly[0]![0], poly[0]![1]);
  for (let i = 1; i < poly.length; i++) {
    const [x0, y0] = poly[i]!;
    const [x1, y1] = poly[(i + 1) % poly.length]!;
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  ctx.closePath();
  if (hasGrain(stroke)) ctx.fillStyle = grainPattern(ctx, stroke.color) ?? stroke.color;
  ctx.globalAlpha = strokeAlpha(stroke);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStamps(ctx: CanvasRenderingContext2D, stroke: Stroke, from: number) {
  const [r, g, b] = rgb(stroke.color);
  for (const s of stampsOf(stroke, from)) {
    const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${s.a})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** Size of the repeating paper-grain tile, in pixels. */
const GRAIN_TILE = 64;
/** Page units per grain pixel, so the grain stays visible when the page is zoomed out. */
const GRAIN_SCALE = 1.6;
const grainCache = new Map<string, CanvasPattern | null>();

/**
 * A repeating tile of the stroke colour with tiny gaps, like graphite on paper.
 * Made from a fixed number sequence, so the grain is the same on every repaint.
 */
function grainPattern(ctx: CanvasRenderingContext2D, color: string): CanvasPattern | null {
  if (grainCache.has(color)) return grainCache.get(color)!;
  const tile = document.createElement('canvas');
  tile.width = GRAIN_TILE;
  tile.height = GRAIN_TILE;
  const tctx = tile.getContext('2d');
  let pattern: CanvasPattern | null = null;
  if (tctx) {
    const img = tctx.createImageData(GRAIN_TILE, GRAIN_TILE);
    const [r, g, b] = rgb(color);
    let seed = 0x2f6b;
    for (let i = 0; i < GRAIN_TILE * GRAIN_TILE; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const n = seed / 0x7fffffff;
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = n < 0.18 ? 0 : Math.round(255 * (0.55 + 0.45 * n));
    }
    tctx.putImageData(img, 0, 0);
    pattern = ctx.createPattern(tile, 'repeat');
    if (pattern && typeof DOMMatrix !== 'undefined') pattern.setTransform(new DOMMatrix().scale(GRAIN_SCALE));
  }
  // A handful of colours per session; keep the cache small anyway.
  if (grainCache.size > 32) grainCache.clear();
  grainCache.set(color, pattern);
  return pattern;
}

/** Canvas compositing for a layer's blend mode (the names match the Canvas ones). */
export const compositeFor = (layer: Pick<Layer, 'blend'>): GlobalCompositeOperation =>
  !layer.blend || layer.blend === 'normal' ? 'source-over' : layer.blend;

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

/** One off-screen image above the active layer and how it mixes with what is under it. */
interface Group {
  ctx: CanvasRenderingContext2D;
  blend: GlobalCompositeOperation;
}

/**
 * The page as off-screen images: the visible layers below the active one, the
 * active layer alone, and everything above it (other layers, then the Capa
 * Cero borders). A live stroke only repaints the active image, and each frame
 * just stacks the images, so the eraser never reaches other layers and stroke
 * latency doesn't grow with the number of layers.
 *
 * Layers above the active one are merged into as few images as their blend
 * modes allow: neighbouring normal layers share one image, and each layer with
 * another blend mode gets its own, so it mixes with everything under it.
 * Outline brushes (ink, pencil, marker) draw their live stroke whole on a
 * separate image each frame, because they can't be painted a piece at a time.
 */
export class LayerStack {
  private below = context();
  private active = context();
  private live = context();
  private pool: CanvasRenderingContext2D[] = [];
  private above: Group[] = [];
  private hasBelow = false;
  private liveShown = false;
  private activeShown = true;
  private activeOpacity = 1;
  private activeBlend: GlobalCompositeOperation = 'source-over';
  private width = 0;
  private height = 0;

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    for (const ctx of [this.below, this.active, this.live, ...this.pool]) {
      ctx.canvas.width = width;
      ctx.canvas.height = height;
    }
  }

  /** The i-th image for layers above the active one, created on first use. */
  private groupImage(i: number): CanvasRenderingContext2D {
    let ctx = this.pool[i];
    if (!ctx) {
      ctx = context();
      ctx.canvas.width = this.width;
      ctx.canvas.height = this.height;
      this.pool.push(ctx);
    }
    clearCanvas(ctx);
    return ctx;
  }

  /** Repaints every image from the drawing; `extra` is a live stroke on the active layer. */
  rebuild(drawing: Drawing, view: View, dpr: number, overlay?: PanelOverlay, extra?: Stroke) {
    const current = activeLayer(drawing);
    const at = drawing.layers.indexOf(current);
    const shown = (layer: Layer) => layer.visible && layer.opacity > 0 && layer.strokes.length > 0;
    // The active image doubles as scratch space while the others are built.
    const paintOnto = (into: CanvasRenderingContext2D, layer: Layer, blend: GlobalCompositeOperation) => {
      paintLayer(this.active, drawing, layer.strokes, view, dpr);
      into.setTransform(1, 0, 0, 1, 0, 0);
      into.globalCompositeOperation = blend;
      into.globalAlpha = layer.opacity;
      into.drawImage(this.active.canvas, 0, 0);
      into.globalAlpha = 1;
      into.globalCompositeOperation = 'source-over';
    };

    // Below: nothing lies under these layers but each other, so one image holds them all.
    clearCanvas(this.below);
    this.hasBelow = false;
    for (const layer of drawing.layers.slice(0, at)) {
      if (!shown(layer)) continue;
      paintOnto(this.below, layer, compositeFor(layer));
      this.hasBelow = true;
    }

    // Above: a new image whenever a layer doesn't use the normal blend.
    this.above = [];
    for (const layer of drawing.layers.slice(at + 1)) {
      if (!shown(layer)) continue;
      const blend = compositeFor(layer);
      let group = this.above[this.above.length - 1];
      if (!group || blend !== 'source-over' || group.blend !== 'source-over') {
        group = { ctx: this.groupImage(this.above.length), blend };
        this.above.push(group);
      }
      paintOnto(group.ctx, layer, 'source-over');
    }
    if (overlay) {
      let group = this.above[this.above.length - 1];
      if (!group || group.blend !== 'source-over') {
        group = { ctx: this.groupImage(this.above.length), blend: 'source-over' };
        this.above.push(group);
      }
      applyView(group.ctx, view, dpr);
      group.ctx.save();
      clipToPage(group.ctx, drawing);
      drawPanels(group.ctx, drawing, overlay, view.scale);
      group.ctx.restore();
    }

    const wholeLive = extra !== undefined && paintStyle(extra) === 'outline';
    paintLayer(this.active, drawing, extra && !wholeLive ? [...current.strokes, extra] : current.strokes, view, dpr);
    clearCanvas(this.live);
    this.liveShown = false;
    if (wholeLive) this.paintLive(drawing, view, dpr, extra, 0);
    this.activeShown = current.visible;
    this.activeOpacity = current.opacity;
    this.activeBlend = compositeFor(current);
  }

  /** Paints the new part of a live stroke (from point `from`); outline brushes repaint it whole. */
  paintLive(drawing: Drawing, view: View, dpr: number, stroke: Stroke, from: number) {
    const whole = paintStyle(stroke) === 'outline';
    const ctx = whole ? this.live : this.active;
    if (whole) clearCanvas(ctx);
    ctx.save();
    applyView(ctx, view, dpr);
    clipStroke(ctx, drawing, stroke);
    drawStroke(ctx, stroke, whole ? 0 : from, true);
    ctx.restore();
    this.liveShown = whole;
  }

  /**
   * A finished outline stroke moves from the live image onto the active one,
   * with its tapered end, so the screen is right without a full repaint.
   */
  commitLive(drawing: Drawing, view: View, dpr: number, stroke: Stroke) {
    if (paintStyle(stroke) !== 'outline') return;
    clearCanvas(this.live);
    this.liveShown = false;
    const ctx = this.active;
    ctx.save();
    applyView(ctx, view, dpr);
    clipToPage(ctx, drawing);
    clipStroke(ctx, drawing, stroke);
    drawStroke(ctx, stroke);
    ctx.restore();
  }

  /** Stacks the images on the visible canvas. */
  compose(ctx: CanvasRenderingContext2D) {
    clearCanvas(ctx);
    if (this.hasBelow) ctx.drawImage(this.below.canvas, 0, 0);
    if (this.activeShown && this.activeOpacity > 0) {
      ctx.globalCompositeOperation = this.activeBlend;
      ctx.globalAlpha = this.activeOpacity;
      ctx.drawImage(this.active.canvas, 0, 0);
      if (this.liveShown) ctx.drawImage(this.live.canvas, 0, 0);
      ctx.globalAlpha = 1;
    }
    for (const group of this.above) {
      ctx.globalCompositeOperation = group.blend;
      ctx.drawImage(group.ctx.canvas, 0, 0);
    }
    ctx.globalCompositeOperation = 'source-over';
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
      a.blend === b.blend &&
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
