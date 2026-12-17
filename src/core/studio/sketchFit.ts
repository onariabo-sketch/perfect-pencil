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
  skeletonSegments,
  wrap180,
  type Figure,
  type JointId,
  type JointTurn,
  type Pose,
  type PoseId,
} from './mannequin';
import { MANNEQUIN_LAYER_ID, openMannequinLayer } from './mannequinLayer';
import { GRID_PREFIX, pagePerspective, perspectiveLayer, type Perspective } from './perspective';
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

/**
 * Splits the sketch layer into sketches: strokes of a favourite's colour,
 * grouped by panel and by being near each other. Tiny marks are left out.
 */
export function findSketches(strokes: readonly Stroke[], favorites: readonly Favorite[], page: { width: number; height: number }): Sketch[] {
  const longSide = Math.max(page.width, page.height);
  const gap = longSide * 0.025;
  const items = strokes
    .filter((s) => s.tool !== 'eraser' && s.points.length > 0)
    .map((s) => ({ s, fav: favoriteByColor(favorites, s.color), box: boxOf(s.points) }))
    .filter((x): x is { s: Stroke; fav: Favorite; box: ReturnType<typeof boxOf> } => !!x.fav);
  // Union-find over strokes of one favourite in one panel whose boxes come within `gap`.
  const parent = items.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]!;
      const b = items[j]!;
      if (a.fav !== b.fav || (a.s.panelId ?? '') !== (b.s.panelId ?? '')) continue;
      const near =
        a.box.minX - gap <= b.box.maxX && b.box.minX - gap <= a.box.maxX && a.box.minY - gap <= b.box.maxY && b.box.minY - gap <= a.box.maxY;
      if (near) parent[root(i)] = root(j);
    }
  }
  const groups = new Map<number, typeof items>();
  items.forEach((x, i) => {
    const r = root(i);
    groups.set(r, [...(groups.get(r) ?? []), x]);
  });
  const out: Sketch[] = [];
  for (const g of groups.values()) {
    const box = boxOf(g.flatMap((x) => [{ x: x.box.minX, y: x.box.minY }, { x: x.box.maxX, y: x.box.maxY }]));
    const size = Math.max(box.maxX - box.minX, box.maxY - box.minY);
    if (size < longSide * 0.04) continue;
    let points = g.flatMap((x) => along(x.s, size / 50));
    if (points.length > MAX_POINTS) {
      const stride = points.length / MAX_POINTS;
      points = Array.from({ length: MAX_POINTS }, (_, i) => points[Math.floor(i * stride)]!);
    }
    out.push({ favorite: g[0]!.fav, points, box });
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
export function mismatch(f: Figure, sketch: readonly Vec[], size: number): number {
  const segs = skeletonSegments(f);
  const cap = size * 0.3;
  let a = 0;
  for (const p of sketch) {
    let best = cap;
    for (const [s, e] of segs) best = Math.min(best, segDist(p, s, e));
    a += best;
  }
  let b = 0;
  let n = 0;
  for (const [s, e] of segs) {
    for (const t of [0, 0.5, 1]) {
      const q = { x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t };
      let best = cap;
      for (const p of sketch) {
        const d = Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
        if (d < best * 1.5) best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y));
      }
      b += best;
      n++;
    }
  }
  return (a / Math.max(1, sketch.length) + (0.6 * b) / n) / size;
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

function descend(base: Figure, start: Params, sketch: readonly Vec[], size: number, passes: number): { p: Params; cost: number } {
  let p = [...start];
  const cost = (q: Params) => mismatch(toFigure(base, q), sketch, size) + relax(q);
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

const START_POSES: readonly PoseId[] = ['stand', 'walk', 'run', 'sit', 'armsUp', 'action'];

/**
 * Fits a favourite's mannequin to one sketch. The pitch comes from the page's
 * perspective; place, size, turn and pose from the sketch.
 */
export function fitSketch(
  sketch: Sketch,
  id: string,
  perspective: Perspective | null,
  page: { width: number; height: number },
): Figure {
  const { box, points } = sketch;
  const size = Math.max(box.maxX - box.minX, box.maxY - box.minY);
  const centre = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  const pitch = pitchFor(perspective, centre, page);
  const body = sketch.favorite;
  const tries: { p: Params; cost: number; base: Figure }[] = [];
  // The first look at each start uses fewer points; the best few get all of them.
  const every = Math.max(1, Math.ceil(points.length / 48));
  const coarse = points.filter((_, i) => i % every === 0);
  for (const poseId of START_POSES) {
    for (const yaw of yawStarts(perspective, centre, page)) {
      const base: Figure = {
        id,
        height: body.height,
        weight: body.weight,
        somatotype: body.somatotype,
        frame: body.frame,
        silhouette: body.silhouette,
        pose: POSES[poseId],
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
      const placed = {
        ...base,
        scale,
        x: centre.x - ((sb.minX + sb.maxX) / 2) * scale,
        y: centre.y - ((sb.minY + sb.maxY) / 2) * scale,
      };
      const quick = descend(placed, fromFigure(placed), coarse, size, 3);
      tries.push({ ...quick, base: placed });
    }
  }
  tries.sort((a, b) => a.cost - b.cost);
  let best: { p: Params; cost: number; base: Figure } | null = null;
  for (const t of tries.slice(0, 3)) {
    const r = descend(t.base, t.p, points, size, 40);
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
  const perspective = pagePerspective(d);
  const made = sketches.slice(0, room).map((s, i) => {
    fitted.set(s.favorite.id, (fitted.get(s.favorite.id) ?? 0) + 1);
    return fitSketch(s, `${FITTED_PREFIX}${i + 1}-${s.favorite.id}`, perspective, d);
  });
  const figures = [...kept, ...made];
  const drawing = {
    ...opened,
    layers: opened.layers.map((l) => (l === target ? { ...l, figures: figures.length ? figures : undefined } : l)),
  };
  return { drawing, fitted, skipped: Math.max(0, sketches.length - room) };
}
