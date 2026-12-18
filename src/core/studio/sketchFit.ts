/**
 * «Boceto a muñeco»: the user sketches a character on the «Boceto de
 * personajes» layer with the colour of one of their favourite mannequins,
 * and the matching 3D mannequin is fitted to each sketch: same place, size,
 * turn and pose. Each separate sketch (each panel, or each drawing apart on
 * the page) gets its own figure. The page's perspective sets how much the
 * figure is seen from above or below, so it sits right in the scene.
 *
 * The fit compares the mannequin's bones (a stick figure) with the sketch's
 * lines and searches for the place, size, turn and joint angles that bring
 * them closest, starting from several poses. It works best with gesture
 * lines and stick figures; a fully shaded drawing fits less well.
 */
import { favoriteByColor, type Favorite } from './favorites';
import { addLayer, moveLayer, setActiveLayer } from './layers';
import {
  MAX_FIGURES,
  MAX_SCALE,
  MIN_SCALE,
  POSES,
  projectFigure,
  skeletonSegments,
  wrap180,
  type Figure,
  type JointId,
  type JointTurn,
  type Pose,
} from './mannequin';
import { MANNEQUIN_LAYER_ID, openMannequinLayer } from './mannequinLayer';
import { GRID_PREFIX, pagePerspective, pagePerspectives, perspectiveIn, perspectiveLayer, type Perspective } from './perspective';
import { MAX_LAYERS, type Drawing, type Layer, type Stroke } from './types';
import type { Vec } from './view';

/** Fixed id of the sketch layer. */
export const SKETCH_LAYER_ID = 'figure-sketch';
/** Ids of fitted figures start with this, so a new fit replaces them. */
export const FITTED_PREFIX = 'sketch-';

export const sketchLayer = (d: Drawing): Layer | undefined => d.layers.find((l) => l.id === SKETCH_LAYER_ID);
export const canAddSketchLayer = (d: Drawing) => !!sketchLayer(d) || d.layers.length < MAX_LAYERS;

/**
 * The tool unlocks once the page's perspective has been detected and its grid
 * drawn, so the figures can follow it.
 */
export function sketchUnlocked(d: Drawing): boolean {
  const layer = perspectiveLayer(d);
  return !!layer && layer.strokes.some((s) => s.id.startsWith(GRID_PREFIX)) && pagePerspective(d) !== null;
}

/**
 * Makes the sketch layer the one to draw on, creating it right above the
 * mannequins (or near the bottom when there are none).
 */
export function openSketchLayer(d: Drawing, name: string): Drawing {
  if (sketchLayer(d)) return setActiveLayer(d, SKETCH_LAYER_ID);
  const added = addLayer(d, SKETCH_LAYER_ID, name);
  if (added === d) return d;
  const below = added.layers.findIndex((l) => l.id === MANNEQUIN_LAYER_ID);
  const perspective = added.layers.findIndex((l) => l.id === 'perspective');
  const at = below >= 0 ? below + 1 : perspective === 0 ? 1 : 0;
  return moveLayer(added, SKETCH_LAYER_ID, at);
}

// ---------- Sketches ----------

export interface Sketch {
  favorite: Favorite;
  /** Points along the sketch's lines, in page units. */
  points: Vec[];
  box: { minX: number; minY: number; maxX: number; maxY: number };
  /** The head, when the sketch has a round closed line near its top (a circle or oval for the head). */
  head?: { x: number; y: number; r: number };
  /** Capa Cero panel the sketch was drawn in, if any (its perspective sets the camera tilt). */
  panelId?: string;
}

/**
 * Finds the head: a closed, roughly round line, a fair size for a head, the
 * highest one in the sketch. Most sketchers start with it, and it tells the
 * fit where the top of the body is.
 */
function findHead(runs: readonly (readonly Vec[])[], box: Sketch['box']): Sketch['head'] {
  const size = Math.max(box.maxX - box.minX, box.maxY - box.minY);
  let best: Sketch['head'];
  for (const run of runs) {
    if (run.length < 6) continue;
    const b = boxOf(run);
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    const d = Math.max(w, h);
    if (d < size * 0.06 || d > size * 0.3 || Math.min(w, h) < d * 0.55) continue;
    const first = run[0]!;
    const last = run[run.length - 1]!;
    if (Math.hypot(first.x - last.x, first.y - last.y) > d * 0.45) continue;
    const c = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    const rs = run.map((p) => Math.hypot(p.x - c.x, p.y - c.y));
    const mean = rs.reduce((a, x) => a + x, 0) / rs.length;
    const spread = Math.sqrt(rs.reduce((a, x) => a + (x - mean) ** 2, 0) / rs.length);
    if (spread > mean * 0.3) continue;
    // The line has to go most of the way round.
    let turn = 0;
    for (let i = 1; i < run.length; i++) {
      const a0 = Math.atan2(run[i - 1]!.y - c.y, run[i - 1]!.x - c.x);
      const a1 = Math.atan2(run[i]!.y - c.y, run[i]!.x - c.x);
      let da = a1 - a0;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      turn += da;
    }
    if (Math.abs(turn) < Math.PI * 1.5) continue;
    if (!best || c.y < best.y) best = { x: c.x, y: c.y, r: mean };
  }
  return best;
}

const boxOf = (pts: readonly Vec[]) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
};

/** Points every `step` page units along a stroke. */
function along(s: Stroke, step: number): Vec[] {
  const out: Vec[] = [];
  const pts = s.points;
  if (pts.length === 0) return out;
  out.push({ x: pts[0]!.x, y: pts[0]!.y });
  let left = step;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    let seg = Math.hypot(b.x - a.x, b.y - a.y);
    let t0 = 0;
    while (seg >= left) {
      t0 += left / Math.hypot(b.x - a.x, b.y - a.y);
      out.push({ x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 });
      seg -= left;
      left = step;
    }
    left -= seg;
  }
  const last = pts[pts.length - 1]!;
  out.push({ x: last.x, y: last.y });
  return out;
}

/** Most points kept per sketch: enough for the shape, few enough to fit fast. */
const MAX_POINTS = 160;

type Run = Stroke['points'];

/**
 * The parts of each stroke the eraser left: the eraser is a stroke too, so a
 * rubbed-out line is still saved under it. Points under a later eraser
 * stroke are dropped, and the stroke splits where they were.
 */
function visibleRuns(strokes: readonly Stroke[]): { s: Stroke; runs: Run[] }[] {
  const out: { s: Stroke; runs: Run[] }[] = [];
  strokes.forEach((s, i) => {
    if (s.tool === 'eraser' || s.points.length === 0) return;
    const erasers = strokes.slice(i + 1).filter((e) => e.tool === 'eraser' && e.points.length > 0);
    if (erasers.length === 0) {
      out.push({ s, runs: [s.points] });
      return;
    }
    const boxes = erasers.map((e) => ({ e, r: (e.size + s.size) / 2, box: boxOf(e.points) }));
    const gone = (p: Vec) =>
      boxes.some(({ e, r, box }) => {
        if (p.x < box.minX - r || p.x > box.maxX + r || p.y < box.minY - r || p.y > box.maxY + r) return false;
        const pts = e.points;
        if (pts.length === 1) return Math.hypot(p.x - pts[0]!.x, p.y - pts[0]!.y) <= r;
        for (let k = 1; k < pts.length; k++) if (segDist(p, pts[k - 1]!, pts[k]!) <= r) return true;
        return false;
      });
    const runs: Run[] = [];
    let run: Stroke['points'][number][] = [];
    for (const p of s.points) {
      if (gone(p)) {
        if (run.length) runs.push(run);
        run = [];
      } else run.push(p);
    }
    if (run.length) runs.push(run);
    if (runs.length) out.push({ s, runs });
  });
  return out;
}

/** Closest distance between two sets of points, giving up once it is clearly over `limit`. */
function near(a: readonly Vec[], b: readonly Vec[], limit: number): boolean {
  for (const p of a) for (const q of b) if (Math.abs(p.x - q.x) <= limit && Math.abs(p.y - q.y) <= limit && Math.hypot(p.x - q.x, p.y - q.y) <= limit) return true;
  return false;
}

/**
 * Splits the sketch layer into sketches: strokes of a favourite's colour,
 * grouped by panel and by their lines coming close to each other (not just
 * their boxes, so an arm reaching over a neighbour doesn't merge two
 * characters). Rubbed-out parts and tiny marks are left out.
 */
export function findSketches(strokes: readonly Stroke[], favorites: readonly Favorite[], page: { width: number; height: number }): Sketch[] {
  const longSide = Math.max(page.width, page.height);
  const gap = longSide * 0.02;
  const items = visibleRuns(strokes)
    .map(({ s, runs }) => {
      const pts = runs.flat();
      // A few points per stroke are enough to tell what touches what.
      const sample = along({ ...s, points: pts }, gap / 2);
      return { s, runs, fav: favoriteByColor(favorites, s.color), box: boxOf(pts), sample };
    })
    .filter((x): x is typeof x & { fav: Favorite } => !!x.fav);
  const parent = items.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]!;
      const b = items[j]!;
      if (a.fav !== b.fav || (a.s.panelId ?? '') !== (b.s.panelId ?? '') || root(i) === root(j)) continue;
      const boxes =
        a.box.minX - gap <= b.box.maxX && b.box.minX - gap <= a.box.maxX && a.box.minY - gap <= b.box.maxY && b.box.minY - gap <= a.box.maxY;
      if (boxes && near(a.sample, b.sample, gap)) parent[root(i)] = root(j);
    }
  }
  const byRoot = new Map<number, typeof items>();
  items.forEach((x, i) => {
    const r = root(i);
    byRoot.set(r, [...(byRoot.get(r) ?? []), x]);
  });
  const boxOfGroup = (g: typeof items) => boxOf(g.flatMap((x) => [{ x: x.box.minX, y: x.box.minY }, { x: x.box.maxX, y: x.box.maxY }]));
  const sizeOf = (b: ReturnType<typeof boxOf>) => Math.max(b.maxX - b.minX, b.maxY - b.minY);
  // A small piece next to a character (a head drawn a little apart, a loose
  // hand) joins that character instead of becoming a figure of its own.
  const groups = [...byRoot.values()].map((g) => ({ g, box: boxOfGroup(g) })).sort((a, b) => sizeOf(b.box) - sizeOf(a.box));
  const kept: typeof groups = [];
  for (const piece of groups) {
    const size = sizeOf(piece.box);
    const host = kept.find((k) => {
      const ks = sizeOf(k.box);
      if (k.g[0]!.fav !== piece.g[0]!.fav || (k.g[0]!.s.panelId ?? '') !== (piece.g[0]!.s.panelId ?? '') || size > ks * 0.35) return false;
      const dx = Math.max(0, k.box.minX - piece.box.maxX, piece.box.minX - k.box.maxX);
      const dy = Math.max(0, k.box.minY - piece.box.maxY, piece.box.minY - k.box.maxY);
      return Math.hypot(dx, dy) <= ks * 0.15;
    });
    if (host) {
      host.g = [...host.g, ...piece.g];
      host.box = boxOfGroup(host.g);
    } else kept.push(piece);
  }
  const out: Sketch[] = [];
  for (const { g, box } of kept) {
    const size = sizeOf(box);
    if (size < longSide * 0.04) continue;
    let points = g.flatMap((x) => x.runs.flatMap((run) => along({ ...x.s, points: run }, size / 50)));
    if (points.length > MAX_POINTS) {
      const stride = points.length / MAX_POINTS;
      points = Array.from({ length: MAX_POINTS }, (_, i) => points[Math.floor(i * stride)]!);
    }
    const runs = g.flatMap((x) => x.runs);
    const head = findHead(runs, box);
    const panelId = g[0]!.s.panelId;
    out.push({ favorite: g[0]!.fav, points, box, ...(head ? { head } : {}), ...(panelId ? { panelId } : {}) });
  }
  // Left to right, top to bottom: the order the figures are numbered in.
  return out.sort((a, b) => a.box.minY - b.box.minY || a.box.minX - b.box.minX);
}

// ---------- Fitting ----------

/** Joint angles the fit may change, with their limits in degrees. */
const FREE: readonly { joint: JointId; axis: 0 | 1 | 2; min: number; max: number }[] = [
  { joint: 'spine', axis: 0, min: -40, max: 70 },
  { joint: 'spine', axis: 2, min: -40, max: 40 },
  { joint: 'chest', axis: 1, min: -40, max: 40 },
  { joint: 'neck', axis: 0, min: -45, max: 45 },
  { joint: 'neck', axis: 2, min: -35, max: 35 },
  { joint: 'lShoulder', axis: 0, min: -180, max: 60 },
  { joint: 'lShoulder', axis: 2, min: -30, max: 180 },
  { joint: 'lElbow', axis: 0, min: -150, max: 0 },
  { joint: 'rShoulder', axis: 0, min: -180, max: 60 },
  { joint: 'rShoulder', axis: 2, min: -180, max: 30 },
  { joint: 'rElbow', axis: 0, min: -150, max: 0 },
  { joint: 'lHip', axis: 0, min: -125, max: 45 },
  { joint: 'lHip', axis: 2, min: -20, max: 70 },
  { joint: 'lKnee', axis: 0, min: 0, max: 150 },
  { joint: 'rHip', axis: 0, min: -125, max: 45 },
  { joint: 'rHip', axis: 2, min: -70, max: 20 },
  { joint: 'rKnee', axis: 0, min: 0, max: 150 },
];

/** Place and turn come first: x, y, log of scale, yaw; then the joints. */
type Params = number[];

const clampParam = (i: number, v: number) => {
  if (i < 4) return i === 3 ? wrap180(v) : v;
  const f = FREE[i - 4]!;
  return Math.min(f.max, Math.max(f.min, v));
};

function toFigure(base: Figure, p: Params): Figure {
  const pose: Pose = {};
  for (const [j, t] of Object.entries(base.pose) as [JointId, JointTurn][]) pose[j] = [...t] as JointTurn;
  FREE.forEach((f, i) => {
    const t = (pose[f.joint] ?? [0, 0, 0]) as JointTurn;
    t[f.axis] = p[4 + i]!;
    pose[f.joint] = t;
  });
  return { ...base, x: p[0]!, y: p[1]!, scale: Math.exp(p[2]!), yaw: p[3]!, pose };
}

function fromFigure(f: Figure): Params {
  return [f.x, f.y, Math.log(f.scale), f.yaw, ...FREE.map((x) => clampParam(4 + FREE.indexOf(x), f.pose[x.joint]?.[x.axis] ?? 0))];
}

function segDist(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/**
 * How far the stick figure is from the sketch, as a share of the sketch's
 * size: sketch lines away from every bone, and bones away from every line.
 * 0 is a perfect match.
 */
/**
 * A sketch prepared for fast fitting: its points in flat arrays, and a grid
 * that holds, for each cell, the distance to the nearest line of the sketch.
 */
interface Field {
  xs: Float64Array;
  ys: Float64Array;
  grid: Float32Array;
  x0: number;
  y0: number;
  cell: number;
  cols: number;
  rows: number;
  cap: number;
}

const FIELD_CELLS = 56;
const fields = new WeakMap<readonly Vec[], Map<number, Field>>();

function fieldOf(pts: readonly Vec[], size: number): Field {
  let bySize = fields.get(pts);
  if (!bySize) fields.set(pts, (bySize = new Map()));
  const known = bySize.get(size);
  if (known) return known;
  const cap = size * 0.3;
  const box = boxOf(pts);
  const cell = Math.max(box.maxX - box.minX, box.maxY - box.minY, 1) / (FIELD_CELLS - 1) || 1;
  const pad = Math.ceil(cap / cell);
  const x0 = box.minX - pad * cell;
  const y0 = box.minY - pad * cell;
  const cols = Math.ceil((box.maxX - box.minX) / cell) + 2 * pad + 1;
  const rows = Math.ceil((box.maxY - box.minY) / cell) + 2 * pad + 1;
  const xs = Float64Array.from(pts, (p) => p.x);
  const ys = Float64Array.from(pts, (p) => p.y);
  const grid = new Float32Array(cols * rows).fill(cap);
  // Each point lowers the cells within `cap` of it.
  const reach = Math.ceil(cap / cell);
  for (let k = 0; k < xs.length; k++) {
    const ci = Math.round((xs[k]! - x0) / cell);
    const ri = Math.round((ys[k]! - y0) / cell);
    for (let r = Math.max(0, ri - reach); r <= Math.min(rows - 1, ri + reach); r++) {
      const dy = y0 + r * cell - ys[k]!;
      for (let c = Math.max(0, ci - reach); c <= Math.min(cols - 1, ci + reach); c++) {
        const dx = x0 + c * cell - xs[k]!;
        const d = Math.sqrt(dx * dx + dy * dy);
        const at = r * cols + c;
        if (d < grid[at]!) grid[at] = d;
      }
    }
  }
  const f = { xs, ys, grid, x0, y0, cell, cols, rows, cap };
  bySize.set(size, f);
  return f;
}

/** Distance from a page point to the sketch's lines, read from the grid (smoothly between cells). */
function lineDistance(f: Field, x: number, y: number): number {
  const u = (x - f.x0) / f.cell;
  const v = (y - f.y0) / f.cell;
  if (u < 0 || v < 0 || u >= f.cols - 1 || v >= f.rows - 1) return f.cap;
  const c = Math.floor(u);
  const r = Math.floor(v);
  const fu = u - c;
  const fv = v - r;
  const g = f.grid;
  const at = r * f.cols + c;
  const top = g[at]! + (g[at + 1]! - g[at]!) * fu;
  const bottom = g[at + f.cols]! + (g[at + f.cols + 1]! - g[at + f.cols]!) * fu;
  return top + (bottom - top) * fv;
}

/** Samples along each bone for the bones-to-lines half of the mismatch. */
const BONE_SAMPLES = [0, 0.25, 0.5, 0.75, 1];

/**
 * How far the stick figure is from the sketch, as a share of the sketch's
 * size: sketch lines away from every bone, and bones away from every line.
 * 0 is a perfect match.
 */
export function mismatch(f: Figure, sketch: readonly Vec[], size: number): number {
  const segs = skeletonSegments(f);
  const field = fieldOf(sketch, size);
  const { xs, ys, cap } = field;
  const n = xs.length;
  const best = new Float64Array(n).fill(cap * cap);
  let b = 0;
  for (const [s, e] of segs) {
    const dx = e.x - s.x;
    const dy = e.y - s.y;
    const l2 = dx * dx + dy * dy;
    for (let k = 0; k < n; k++) {
      const px = xs[k]! - s.x;
      const py = ys[k]! - s.y;
      let t = l2 > 0 ? (px * dx + py * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - dx * t;
      const qy = py - dy * t;
      const d2 = qx * qx + qy * qy;
      if (d2 < best[k]!) best[k] = d2;
    }
    for (const t of BONE_SAMPLES) b += lineDistance(field, s.x + dx * t, s.y + dy * t);
  }
  let a = 0;
  for (let k = 0; k < n; k++) a += Math.sqrt(best[k]!);
  return (a / Math.max(1, n) + (0.6 * b) / (segs.length * BONE_SAMPLES.length)) / size;
}

const RING = Array.from({ length: 10 }, (_, i) => [Math.cos((i * Math.PI) / 5), Math.sin((i * Math.PI) / 5)] as const);

/**
 * Like `mismatch`, for a sketch drawn as outlines (or shaded): compares the
 * lines with the outline of the mannequin's parts instead of its bones.
 * Lines inside a part (shading) cost half.
 */
export function contourMismatch(f: Figure, sketch: readonly Vec[], size: number): number {
  const blobs = projectFigure(f).blobs.filter((o) => o.tone !== 2 && o.a > 0.5);
  const field = fieldOf(sketch, size);
  const { xs, ys, cap } = field;
  const n = xs.length;
  const m = blobs.map((o) => ({ o, c: Math.cos(o.angle), s: Math.sin(o.angle), b: Math.max(o.b, 0.5) }));
  let a = 0;
  for (let k = 0; k < n; k++) {
    let best = cap;
    for (const { o, c, s, b } of m) {
      const dx = xs[k]! - o.x;
      const dy = ys[k]! - o.y;
      const u = dx * c + dy * s;
      const v = -dx * s + dy * c;
      const r = Math.sqrt((u / o.a) ** 2 + (v / b) ** 2);
      const len = Math.sqrt(u * u + v * v);
      const d = r > 1e-6 ? (Math.abs(r - 1) * len) / r : b;
      const cost = r < 1 ? d * 0.5 : d;
      if (cost < best) best = cost;
    }
    a += best;
  }
  let bsum = 0;
  let count = 0;
  for (let i = 0; i < m.length; i++) {
    const { o, c, s, b } = m[i]!;
    for (const [cu, sv] of RING) {
      const x = o.x + o.a * cu * c - b * sv * s;
      const y = o.y + o.a * cu * s + b * sv * c;
      // Outline hidden behind a nearer part isn't drawn.
      let hidden = false;
      for (let j = i + 1; j < m.length && !hidden; j++) {
        const q = m[j]!;
        const dx = x - q.o.x;
        const dy = y - q.o.y;
        const u = dx * q.c + dy * q.s;
        const v = -dx * q.s + dy * q.c;
        hidden = (u / q.o.a) ** 2 + (v / q.b) ** 2 < 0.85;
      }
      if (hidden) continue;
      bsum += lineDistance(field, x, y);
      count++;
    }
  }
  return (a / Math.max(1, n) + (0.6 * bsum) / Math.max(1, count)) / size;
}

/**
 * Mild pull toward a relaxed pose, so unseen joints don't twist, and toward
 * facing the viewer: a line drawing looks the same from the front and from
 * behind, and most sketches face forward.
 */
const relax = (p: Params) => {
  let r = 0;
  for (let i = 4; i < p.length; i++) r += (p[i]! / 90) ** 2;
  const back = Math.max(0, Math.abs(wrap180(p[3]!)) - 90) / 90;
  return (0.004 * r) / FREE.length + 0.0015 * back;
};

/** Where the head's centre is on the page: halfway up the neck-to-crown line. */
function headCentre(f: Figure): Vec {
  const [a, b] = skeletonSegments(f)[3]!;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

const HEAD_WEIGHT = 0.2;
/** The full cost: mismatch with the lines, the head in its circle, and the mild pulls. */
function costOf(f: Figure, p: Params, sketch: Sketch, pts: readonly Vec[], size: number, outline: boolean): number {
  let c = (outline ? contourMismatch(f, pts, size) : mismatch(f, pts, size)) + relax(p);
  // In an outline drawing hands and feet are small closed loops too, so the head isn't trusted there.
  if (sketch.head && !outline) {
    const h = headCentre(f);
    c += HEAD_WEIGHT * Math.min(0.3, Math.hypot(h.x - sketch.head.x, h.y - sketch.head.y) / size);
  }
  return c;
}

/** Index pairs of left and right limb angles, and whether the side-to-side angle flips sign. */
const SWAPS: readonly (readonly [number, number, boolean][])[] = (() => {
  const at = (joint: JointId, axis: number) => 4 + FREE.findIndex((f) => f.joint === joint && f.axis === axis);
  return [
    [
      [at('lShoulder', 0), at('rShoulder', 0), false],
      [at('lShoulder', 2), at('rShoulder', 2), true],
      [at('lElbow', 0), at('rElbow', 0), false],
    ],
    [
      [at('lHip', 0), at('rHip', 0), false],
      [at('lHip', 2), at('rHip', 2), true],
      [at('lKnee', 0), at('rKnee', 0), false],
    ],
  ];
})();

function descend(
  base: Figure,
  start: Params,
  sketch: Sketch,
  pts: readonly Vec[],
  size: number,
  passes: number,
  outline: boolean,
): { p: Params; cost: number } {
  let p = [...start];
  const cost = (q: Params) => costOf(toFigure(base, q), q, sketch, pts, size, outline);
  let best = cost(p);
  const steps = [size * 0.08, size * 0.08, 0.12, 30, ...FREE.map(() => 30)];
  const floor = [size * 0.004, size * 0.004, 0.006, 2, ...FREE.map(() => 2)];
  for (let pass = 0; pass < passes; pass++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) {
      for (const dir of [1, -1]) {
        const q = [...p];
        q[i] = clampParam(i, q[i]! + dir * steps[i]!);
        if (q[i] === p[i]) continue;
        const c = cost(q);
        if (c < best) {
          best = c;
          p = q;
          moved = true;
          break;
        }
      }
    }
    if (!moved) {
      // Stuck: try trading the left and right arms (or legs), a common wrong turn.
      for (const swap of SWAPS) {
        const q = [...p];
        for (const [a, b, flip] of swap) {
          q[a] = clampParam(a, flip ? -p[b]! : p[b]!);
          q[b] = clampParam(b, flip ? -p[a]! : p[a]!);
        }
        const c = cost(q);
        if (c < best) {
          best = c;
          p = q;
          moved = true;
        }
      }
    }
    if (!moved) {
      let anyLeft = false;
      for (let i = 0; i < steps.length; i++) {
        steps[i] = Math.max(floor[i]!, steps[i]! / 2);
        if (steps[i]! > floor[i]!) anyLeft = true;
      }
      if (!anyLeft) break;
    }
  }
  return { p, cost: best };
}

/** Pitch from the horizon: a figure below it is seen from above, and above it, from below. */
export function pitchFor(perspective: Perspective | null, at: Vec, page: { width: number; height: number }): number {
  if (!perspective) return 0;
  const { at: h, dir } = perspective.horizon;
  let n = { x: -dir.y, y: dir.x };
  if (n.y < 0) n = { x: -n.x, y: -n.y };
  const dist = (at.x - h.x) * n.x + (at.y - h.y) * n.y;
  const focal = Math.max(page.width, page.height);
  return Math.max(-60, Math.min(60, Math.round((Math.atan(dist / focal) * 180) / Math.PI)));
}

/** Turns worth trying: front, sides, back, and toward each vanishing point. */
function yawStarts(perspective: Perspective | null, at: Vec, page: { width: number; height: number }): number[] {
  const out = [0, 45, -45, 90, -90, 180];
  const focal = Math.max(page.width, page.height);
  for (const vp of perspective?.points ?? []) {
    if (!vp.finite) continue;
    const y = (Math.atan2(vp.at.x - at.x, focal) * 180) / Math.PI;
    for (const c of [y, -y, y + 90, y - 90]) {
      const w = wrap180(c);
      if (out.every((o) => Math.abs(wrap180(o - w)) > 12)) out.push(w);
    }
  }
  return out;
}

/** How much better the outline fit must be to treat a sketch as an outline drawing. */
const OUTLINE_RATIO = 0.72;

/** Starting poses that also get an outline fit. */
const OUTLINE_STARTS = 8;

/**
 * Poses the search starts from: the library's, plus one reaching toward the
 * viewer, so arms and legs drawn short (foreshortened) have a start nearby.
 */
const START_POSES: readonly Pose[] = [
  ...(['stand', 'walk', 'run', 'sit', 'armsUp', 'action'] as const).map((id) => POSES[id]),
  {
    lShoulder: [-80, 0, 12],
    rShoulder: [-80, 0, -12],
    lElbow: [-15, 0, 0],
    rElbow: [-15, 0, 0],
    lHip: [-70, 0, 4],
    lKnee: [35, 0, 0],
  },
];

/**
 * Fits a favourite's mannequin to one sketch. The pitch comes from the page's
 * perspective; place, size, turn and pose from the sketch.
 */
export function fitSketch(
  sketch: Sketch,
  id: string,
  perspective: Perspective | null,
  page: { width: number; height: number },
  opts: { pitch?: number } = {},
): Figure {
  const { box, points } = sketch;
  const size = Math.max(box.maxX - box.minX, box.maxY - box.minY);
  const centre = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  const pitch = opts.pitch ?? pitchFor(perspective, centre, page);
  const body = sketch.favorite;
  const tries: { p: Params; cost: number; base: Figure; outline: boolean }[] = [];
  // The first look at each start uses fewer points; the best few get all of them.
  const every = Math.max(1, Math.ceil(points.length / 48));
  const coarse = points.filter((_, i) => i % every === 0);
  const starts: Figure[] = [];
  for (const startPose of START_POSES) {
    for (const yaw of yawStarts(perspective, centre, page)) {
      const base: Figure = {
        id,
        height: body.height,
        weight: body.weight,
        somatotype: body.somatotype,
        frame: body.frame,
        silhouette: body.silhouette,
        pose: startPose,
        x: 0,
        y: 0,
        scale: 1,
        yaw,
        pitch,
      };
      // Size and place the starting pose over the sketch's box.
      const segs = skeletonSegments(base).flat();
      const sb = boxOf(segs);
      const k = (box.maxY - box.minY) / Math.max(1e-6, sb.maxY - sb.minY);
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, k));
      starts.push({
        ...base,
        scale,
        x: centre.x - ((sb.minX + sb.maxX) / 2) * scale,
        y: centre.y - ((sb.minY + sb.maxY) / 2) * scale,
      });
    }
  }
  for (const placed of starts) {
    const quick = descend(placed, fromFigure(placed), sketch, coarse, size, 3, false);
    tries.push({ ...quick, base: placed, outline: false });
  }
  // The outline fit is slower, so it only starts from the poses that looked best as bones.
  const promising = [...tries].sort((a, b) => a.cost - b.cost).slice(0, OUTLINE_STARTS);
  for (const t of promising) {
    const quick = descend(t.base, fromFigure(t.base), sketch, coarse, size, 3, true);
    tries.push({ ...quick, base: t.base, outline: true });
  }
  tries.sort((a, b) => a.cost - b.cost);
  // Outline (or shaded) drawings fit the parts' outlines clearly better than the bones.
  const bestStick = tries.find((t) => !t.outline)?.cost ?? Infinity;
  const bestOutline = tries.find((t) => t.outline)?.cost ?? Infinity;
  const outline = bestOutline < bestStick * OUTLINE_RATIO;
  let best: { p: Params; cost: number; base: Figure } | null = null;
  for (const t of tries.filter((x) => x.outline === outline).slice(0, 3)) {
    const r = descend(t.base, t.p, sketch, points, size, 40, t.outline);
    if (!best || r.cost < best.cost) best = { ...r, base: t.base };
  }
  best ??= tries[0]!;
  const f = toFigure(best.base, best.p);
  const pose: Pose = {};
  for (const [j, t] of Object.entries(f.pose) as [JointId, JointTurn][]) {
    const r = t.map((v) => Math.round(v * 10) / 10) as JointTurn;
    if (r.some((v) => v !== 0)) pose[j] = r;
  }
  return { ...f, pose, scale: Math.min(MAX_SCALE, Math.max(MIN_SCALE, f.scale)), yaw: wrap180(f.yaw) };
}

export interface FitResult {
  drawing: Drawing;
  /** Figures fitted, per favourite id. */
  fitted: Map<string, number>;
  /** Sketches left out because the page already has the most figures. */
  skipped: number;
}

/**
 * Fits every sketch on the sketch layer. Figures from an earlier fit are
 * replaced; figures placed by hand stay. One undo step.
 */
export function fitSketches(d: Drawing, favorites: readonly Favorite[], mannequinName: string): FitResult {
  const fitted = new Map<string, number>();
  const layer = sketchLayer(d);
  if (!layer || !sketchUnlocked(d)) return { drawing: d, fitted, skipped: 0 };
  const sketches = findSketches(layer.strokes, favorites, d);
  const opened = openMannequinLayer(d, mannequinName);
  const target = opened.layers.find((l) => l.id === MANNEQUIN_LAYER_ID);
  if (!target || target.locked || !target.visible) return { drawing: d, fitted, skipped: sketches.length };
  const kept = (target.figures ?? []).filter((f) => !f.id.startsWith(FITTED_PREFIX));
  const room = Math.max(0, MAX_FIGURES - kept.length);
  const perspectives = pagePerspectives(d);
  const made = sketches.slice(0, room).map((s, i) => {
    fitted.set(s.favorite.id, (fitted.get(s.favorite.id) ?? 0) + 1);
    // Each panel is its own shot: its own perspective, else the page's.
    const perspective = perspectiveIn(perspectives, s.panelId) ?? pagePerspective(d);
    return fitSketch(s, `${FITTED_PREFIX}${i + 1}-${s.favorite.id}`, perspective, d);
  });
  const figures = [...kept, ...made];
  const drawing = {
    ...opened,
    layers: opened.layers.map((l) => (l === target ? { ...l, figures: figures.length ? figures : undefined } : l)),
  };
  return { drawing, fitted, skipped: Math.max(0, sketches.length - room) };
}
