/**
 * Perspective assistant. The user draws a few straight guide lines over the
 * page (edges of a building, a road, a table). `detectPerspective` reads them,
 * finds where they meet (their vanishing points) and decides whether the scene
 * is in 1, 2 or 3-point perspective; `perspectiveGrid` then draws the matching
 * guide grid, and `snapToPerspective` makes straight lines follow it.
 *
 * Everything lives on one ordinary layer, «Perspectiva», at the bottom of the
 * page: the guides the user drew and the grid strokes (whose ids start with
 * GRID_PREFIX). So the grid can be hidden, erased or undone like any stroke, and
 * the file format doesn't change.
 */

import { addLayer, moveLayer, setActiveLayer, setLayerOpacity } from './layers';
import { MAX_LAYERS, type Drawing, type Layer, type Stroke, type StrokePoint } from './types';
import type { Vec } from './view';

/** Fixed id of the perspective layer (one per page). */
export const PERSPECTIVE_LAYER_ID = 'perspective';
/** Ids of generated grid strokes start with this, so a new detection can replace them. */
export const GRID_PREFIX = 'pgrid-';
export const GRID_COLOR = '#2e86de';
export const HORIZON_COLOR = '#c0392b';

export type PerspectiveKind = 'one' | 'two' | 'three';

/** A vanishing point: a place on (or off) the page, or, at infinity, a direction lines stay parallel to. */
export type VanishingPoint =
  | { finite: true; at: Vec; lines: number }
  | { finite: false; dir: Vec; lines: number };

export interface Perspective {
  kind: PerspectiveKind;
  /** Finite points first: the ones on the horizon, then (3-point) the vertical one. */
  points: VanishingPoint[];
  /** The horizon: a point on it and its direction. */
  horizon: { at: Vec; dir: Vec };
}

export type Detection =
  | { ok: true; perspective: Perspective; guides: number }
  | { ok: false; reason: 'few' | 'parallel'; guides: number };

/** A straight guide read from a stroke. */
export interface Guide {
  mid: Vec;
  dir: Vec;
  length: number;
}

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Vec) => Math.hypot(v.x, v.y);
const unit = (v: Vec): Vec => {
  const l = len(v) || 1;
  return { x: v.x / l, y: v.y / l };
};
const deg = Math.PI / 180;

/** A stroke counts as a guide when it is long and straight: its widest wobble is under this share of its length. */
const STRAIGHT_SHARE = 0.05;
/** Shortest guide, as a share of the page's longer side. */
const MIN_GUIDE_SHARE = 0.03;
/** A line supports a vanishing point when it points at it within this angle. */
const SUPPORT_ANGLE = 3 * deg;
/** A meeting point farther than this many page sizes from the page counts as infinitely far (parallel lines). */
const FAR_PAGES = 25;
/** A vanishing point lies at least this many half-lengths from a guide's middle (past its end). */
const BEYOND_END = 1.25;
/** Guides whose directions differ by less than this are drawn as parallel, even if they would meet far away. */
const PARALLEL_SPREAD = 1.5 * deg;
/** Lines this close to vertical, when parallel, are the verticals of 1 and 2-point perspective. */
const VERTICAL_ANGLE = 12 * deg;

/** Fits a straight line to a stroke (least squares); null when the stroke is too short or too curved. */
export function guideOf(s: Pick<Stroke, 'points'>, minLength: number): Guide | null {
  const pts = s.points;
  if (pts.length < 2) return null;
  let mx = 0;
  let my = 0;
  for (const p of pts) {
    mx += p.x;
    my += p.y;
  }
  mx /= pts.length;
  my /= pts.length;
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const p of pts) {
    const dx = p.x - mx;
    const dy = p.y - my;
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  }
  // Main axis of the points.
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  const dir = { x: Math.cos(angle), y: Math.sin(angle) };
  let lo = Infinity;
  let hi = -Infinity;
  let wobble = 0;
  for (const p of pts) {
    const dx = p.x - mx;
    const dy = p.y - my;
    const along = dx * dir.x + dy * dir.y;
    lo = Math.min(lo, along);
    hi = Math.max(hi, along);
    wobble = Math.max(wobble, Math.abs(dx * -dir.y + dy * dir.x));
  }
  const length = hi - lo;
  if (length < minLength || wobble > length * STRAIGHT_SHARE) return null;
  const mid = { x: mx + dir.x * ((lo + hi) / 2), y: my + dir.y * ((lo + hi) / 2) };
  return { mid, dir, length };
}

/** The guides among a layer's strokes (generated grid strokes and erasers excluded). */
export function guidesOf(strokes: readonly Stroke[], page: { width: number; height: number }): Guide[] {
  const min = Math.max(page.width, page.height) * MIN_GUIDE_SHARE;
  const out: Guide[] = [];
  for (const s of strokes) {
    if (s.tool !== 'brush' || s.id.startsWith(GRID_PREFIX)) continue;
    const g = guideOf(s, min);
    if (g) out.push(g);
  }
  return out;
}

/** Angle between a guide and the direction to a vanishing point (0 when it points straight at it). */
function miss(g: Guide, vp: VanishingPoint): number {
  if (vp.finite) {
    // Lines meet at a vanishing point beyond their ends; where two edges touch (a box corner) is not one.
    const along = (vp.at.x - g.mid.x) * g.dir.x + (vp.at.y - g.mid.y) * g.dir.y;
    if (Math.abs(along) < (g.length / 2) * BEYOND_END) return Math.PI;
  }
  const d = vp.finite ? unit(sub(vp.at, g.mid)) : vp.dir;
  const dot = Math.abs(g.dir.x * d.x + g.dir.y * d.y);
  return Math.acos(Math.min(1, dot));
}

/** Where two guides meet: a point, or (nearly parallel) a direction. */
function meet(a: Guide, b: Guide, far: number, centre: Vec): VanishingPoint {
  const cross = a.dir.x * b.dir.y - a.dir.y * b.dir.x;
  const w = sub(b.mid, a.mid);
  if (Math.abs(cross) > 1e-9) {
    const t = (w.x * b.dir.y - w.y * b.dir.x) / cross;
    const at = { x: a.mid.x + a.dir.x * t, y: a.mid.y + a.dir.y * t };
    if (len(sub(at, centre)) < far) return { finite: true, at, lines: 0 };
  }
  const d = a.dir.x * b.dir.x + a.dir.y * b.dir.y >= 0 ? b.dir : { x: -b.dir.x, y: -b.dir.y };
  return { finite: false, dir: unit({ x: a.dir.x + d.x, y: a.dir.y + d.y }), lines: 0 };
}

/** Best point for a group of guides: least squares over their lines (weighted by length), or their shared direction. */
function refine(group: readonly Guide[], seed: VanishingPoint, far: number, centre: Vec): VanishingPoint {
  if (!seed.finite) {
    let x = 0;
    let y = 0;
    for (const g of group) {
      const s = g.dir.x * seed.dir.x + g.dir.y * seed.dir.y >= 0 ? 1 : -1;
      x += g.dir.x * s * g.length;
      y += g.dir.y * s * g.length;
    }
    return { finite: false, dir: unit({ x, y }), lines: group.length };
  }
  // Lines that barely converge (hand-drawn parallels) meet at infinity.
  let spread = 0;
  for (const g of group) spread = Math.max(spread, Math.acos(Math.min(1, Math.abs(g.dir.x * group[0]!.dir.x + g.dir.y * group[0]!.dir.y))));
  if (spread < PARALLEL_SPREAD) return refine(group, { finite: false, dir: group[0]!.dir, lines: 0 }, far, centre);
  // Minimise the squared distance from the point to every line (normal form n·p = n·mid).
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  let e = 0;
  for (const g of group) {
    const n = { x: -g.dir.y, y: g.dir.x };
    const k = n.x * g.mid.x + n.y * g.mid.y;
    const w = g.length;
    a += w * n.x * n.x;
    b += w * n.x * n.y;
    c += w * n.y * n.y;
    d += w * n.x * k;
    e += w * n.y * k;
  }
  const det = a * c - b * b;
  if (Math.abs(det) < 1e-9) return { ...seed, lines: group.length };
  const at = { x: (d * c - b * e) / det, y: (a * e - b * d) / det };
  if (len(sub(at, centre)) >= far) return refine(group, { finite: false, dir: group[0]!.dir, lines: 0 }, far, centre);
  return { finite: true, at, lines: group.length };
}

/** Finds up to three vanishing points that explain the guides best (each needs at least two guides). */
export function vanishingPoints(guides: readonly Guide[], page: { width: number; height: number }): VanishingPoint[] {
  const centre = { x: page.width / 2, y: page.height / 2 };
  const far = Math.max(page.width, page.height) * FAR_PAGES;
  let left = [...guides];
  const found: VanishingPoint[] = [];
  while (found.length < 3 && left.length >= 2) {
    let best: { vp: VanishingPoint; group: Guide[]; score: number } | null = null;
    for (let i = 0; i < left.length; i++) {
      for (let j = i + 1; j < left.length; j++) {
        const vp = meet(left[i]!, left[j]!, far, centre);
        const group = left.filter((g) => miss(g, vp) <= SUPPORT_ANGLE);
        if (group.length < 2) continue;
        const score = group.reduce((sum, g) => sum + g.length, 0);
        if (!best || score > best.score) best = { vp, group, score };
      }
    }
    if (!best) break;
    const vp = refine(best.group, best.vp, far, centre);
    found.push(vp);
    const used = new Set(best.group);
    left = left.filter((g) => !used.has(g));
  }
  return found;
}

/**
 * Reads the guides and decides the kind of perspective:
 * - 1 point: one meeting point (the rest of the lines are parallel);
 * - 2 points: two meeting points on the horizon, verticals parallel;
 * - 3 points: also a third, above or below, where the verticals meet.
 */
export function detectPerspective(strokes: readonly Stroke[], page: { width: number; height: number }): Detection {
  const guides = guidesOf(strokes, page);
  if (guides.length < 2) return { ok: false, reason: 'few', guides: guides.length };
  const vps = vanishingPoints(guides, page);
  const finite = vps.filter((v): v is Extract<VanishingPoint, { finite: true }> => v.finite);
  const parallel = vps.filter((v): v is Extract<VanishingPoint, { finite: false }> => !v.finite);
  if (finite.length === 0) return { ok: false, reason: vps.length ? 'parallel' : 'few', guides: guides.length };

  if (finite.length === 1) {
    const at = finite[0]!.at;
    return {
      ok: true,
      guides: guides.length,
      perspective: { kind: 'one', points: [...finite, ...parallel], horizon: { at, dir: { x: 1, y: 0 } } },
    };
  }

  // The horizon joins the pair of points that lies most level; any third point is the vertical one.
  let pair: [number, number] = [0, 1];
  let flattest = Infinity;
  for (let i = 0; i < finite.length; i++)
    for (let j = i + 1; j < finite.length; j++) {
      const d = unit(sub(finite[j]!.at, finite[i]!.at));
      const tilt = Math.abs(d.y);
      if (tilt < flattest) {
        flattest = tilt;
        pair = [i, j];
      }
    }
  if (finite.length === 2 && flattest > Math.sin(45 * deg)) {
    // Two points one above the other: one on the horizon, and the one the verticals meet at (3 points, one not drawn).
    const centreY = page.height / 2;
    const [level, vertical] = [...finite].sort((a, b) => Math.abs(a.at.y - centreY) - Math.abs(b.at.y - centreY));
    return {
      ok: true,
      guides: guides.length,
      perspective: {
        kind: 'three',
        points: [level!, vertical!, ...parallel],
        horizon: { at: level!.at, dir: { x: 1, y: 0 } },
      },
    };
  }
  const onHorizon = [finite[pair[0]]!, finite[pair[1]]!].sort((a, b) => a.at.x - b.at.x);
  const rest = finite.filter((_, i) => i !== pair[0] && i !== pair[1]);
  const dir = unit(sub(onHorizon[1]!.at, onHorizon[0]!.at));
  const horizon = { at: onHorizon[0]!.at, dir: dir.x < 0 ? { x: -dir.x, y: -dir.y } : dir };
  const kind: PerspectiveKind = rest.length ? 'three' : 'two';
  return { ok: true, guides: guides.length, perspective: { kind, points: [...onHorizon, ...rest, ...parallel], horizon } };
}

/** The part of the line through `at` along `dir` that lies on the page, or null. */
export function clipToPage(at: Vec, dir: Vec, page: { width: number; height: number }): [Vec, Vec] | null {
  let lo = -Infinity;
  let hi = Infinity;
  const axes: [number, number, number][] = [
    [at.x, dir.x, page.width],
    [at.y, dir.y, page.height],
  ];
  for (const [p, d, max] of axes) {
    if (Math.abs(d) < 1e-12) {
      if (p < 0 || p > max) return null;
      continue;
    }
    const t1 = (0 - p) / d;
    const t2 = (max - p) / d;
    lo = Math.max(lo, Math.min(t1, t2));
    hi = Math.min(hi, Math.max(t1, t2));
  }
  if (!(hi > lo)) return null;
  return [
    { x: at.x + dir.x * lo, y: at.y + dir.y * lo },
    { x: at.x + dir.x * hi, y: at.y + dir.y * hi },
  ];
}

/** Like `clipToPage`, but only the half-line from `from` (a ray leaving a vanishing point). */
function clipRay(from: Vec, dir: Vec, page: { width: number; height: number }): [Vec, Vec] | null {
  const seg = clipToPage(from, dir, page);
  if (!seg) return null;
  const t = (p: Vec) => (p.x - from.x) * dir.x + (p.y - from.y) * dir.y;
  const [a, b] = seg;
  const ta = t(a);
  const tb = t(b);
  if (Math.max(ta, tb) <= 0) return null;
  const start = Math.min(ta, tb) < 0 ? from : ta < tb ? a : b;
  return [start, ta < tb ? b : a];
}

/** Rays per vanishing point, and parallel lines per direction, in the grid. */
const RAYS = 24;
const PARALLELS = 18;
const GRID_SIZE = 2;
const HORIZON_SIZE = 4;
const POINT_STEP = 60;

function segmentStroke(id: string, [a, b]: [Vec, Vec], color: string, size: number): Stroke {
  const n = Math.max(1, Math.ceil(len(sub(b, a)) / POINT_STEP));
  const points: StrokePoint[] = [];
  for (let i = 0; i <= n; i++) points.push({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n, p: 1, t: i });
  return { id, tool: 'brush', color, size, pressure: false, points };
}

/** The guide grid: rays from each vanishing point, parallels for the parallel directions, and the horizon. */
export function perspectiveGrid(p: Perspective, page: { width: number; height: number }, newId: () => string): Stroke[] {
  const out: Stroke[] = [];
  const add = (seg: [Vec, Vec] | null, color = GRID_COLOR, size = GRID_SIZE) => {
    if (seg) out.push(segmentStroke(GRID_PREFIX + newId(), seg, color, size));
  };
  const corners = [
    { x: 0, y: 0 },
    { x: page.width, y: 0 },
    { x: page.width, y: page.height },
    { x: 0, y: page.height },
  ];

  const dirs: Vec[] = [];
  for (const vp of p.points) {
    if (!vp.finite) {
      dirs.push(vp.dir);
      continue;
    }
    const { at } = vp;
    const inside = at.x >= 0 && at.x <= page.width && at.y >= 0 && at.y <= page.height;
    if (inside) {
      for (let i = 0; i < RAYS; i++) {
        const a = (i / RAYS) * Math.PI * 2;
        add(clipRay(at, { x: Math.cos(a), y: Math.sin(a) }, page));
      }
      continue;
    }
    // Spread the rays over the angle the page takes up as seen from the point.
    const toCentre = Math.atan2(page.height / 2 - at.y, page.width / 2 - at.x);
    const rel = corners.map((c) => {
      let r = Math.atan2(c.y - at.y, c.x - at.x) - toCentre;
      while (r > Math.PI) r -= Math.PI * 2;
      while (r < -Math.PI) r += Math.PI * 2;
      return r;
    });
    const lo = Math.min(...rel);
    const hi = Math.max(...rel);
    for (let i = 0; i <= RAYS; i++) {
      const a = toCentre + lo + ((hi - lo) * i) / RAYS;
      add(clipRay(at, { x: Math.cos(a), y: Math.sin(a) }, page));
    }
  }

  // Parallel families: the ones found, plus the usual ones the kind implies (verticals; also horizontals in 1-point).
  const want: Vec[] = [...dirs];
  const has = (d: Vec) => want.some((w) => Math.abs(w.x * d.x + w.y * d.y) > Math.cos(VERTICAL_ANGLE));
  if (p.kind !== 'three' && !has({ x: 0, y: 1 })) want.push({ x: 0, y: 1 });
  if (p.kind === 'one' && !has({ x: 1, y: 0 })) want.push({ x: 1, y: 0 });
  for (const d of want) {
    const n = { x: -d.y, y: d.x };
    const proj = corners.map((c) => c.x * n.x + c.y * n.y);
    const lo = Math.min(...proj);
    const hi = Math.max(...proj);
    for (let i = 1; i < PARALLELS; i++) {
      const k = lo + ((hi - lo) * i) / PARALLELS;
      add(clipToPage({ x: n.x * k, y: n.y * k }, d, page));
    }
  }

  add(clipToPage(p.horizon.at, p.horizon.dir, page), HORIZON_COLOR, HORIZON_SIZE);
  return out;
}

/** Directions a straight line may take from `from`: toward each point, or along each parallel family (and the verticals). */
function directions(p: Perspective, from: Vec): Vec[] {
  const out: Vec[] = [];
  for (const vp of p.points) {
    if (vp.finite) {
      const d = sub(vp.at, from);
      if (len(d) > 1e-6) out.push(unit(d));
    } else out.push(vp.dir);
  }
  if (p.kind !== 'three') out.push({ x: 0, y: 1 });
  if (p.kind === 'one') out.push({ x: 1, y: 0 });
  return out;
}

/** Moves the end of a line dragged from `a` to `b` onto the perspective direction closest to it. */
export function snapToPerspective(p: Perspective, a: Vec, b: Vec): Vec {
  const v = sub(b, a);
  const l = len(v);
  if (l < 1e-6) return b;
  let best: Vec | null = null;
  let bestDot = -1;
  for (const d of directions(p, a)) {
    const dot = Math.abs((v.x * d.x + v.y * d.y) / l);
    if (dot > bestDot) {
      bestDot = dot;
      best = d;
    }
  }
  if (!best) return b;
  const t = v.x * best.x + v.y * best.y;
  return { x: a.x + best.x * t, y: a.y + best.y * t };
}

/** The page's perspective layer, if it has one. */
export const perspectiveLayer = (d: Drawing): Layer | undefined => d.layers.find((l) => l.id === PERSPECTIVE_LAYER_ID);

const LAYER_OPACITY = 0.6;

/** Whether the perspective layer can be added (it needs a free layer slot). */
export const canAddPerspective = (d: Drawing) => !!perspectiveLayer(d) || d.layers.length < MAX_LAYERS;

/** Makes the perspective layer the one to draw on, creating it at the bottom (the background) if needed. */
export function openPerspectiveLayer(d: Drawing, name: string): Drawing {
  if (perspectiveLayer(d)) return setActiveLayer(d, PERSPECTIVE_LAYER_ID);
  const added = addLayer(d, PERSPECTIVE_LAYER_ID, name);
  if (added === d) return d;
  // Half see-through, so the grid guides without competing with the drawing.
  return setLayerOpacity(moveLayer(added, PERSPECTIVE_LAYER_ID, 0), PERSPECTIVE_LAYER_ID, LAYER_OPACITY);
}

/** Replaces the grid on the perspective layer with a new one for `p` (the user's guides stay). */
export function applyGrid(d: Drawing, p: Perspective, newId: () => string): Drawing {
  const layer = perspectiveLayer(d);
  if (!layer || layer.locked) return d;
  const guides = layer.strokes.filter((s) => !s.id.startsWith(GRID_PREFIX));
  const grid = perspectiveGrid(p, d, newId);
  return { ...d, layers: d.layers.map((l) => (l === layer ? { ...l, strokes: [...grid, ...guides] } : l)) };
}

/** Removes the grid, keeping the guides. */
export function clearGrid(d: Drawing): Drawing {
  const layer = perspectiveLayer(d);
  if (!layer || layer.locked || !layer.strokes.some((s) => s.id.startsWith(GRID_PREFIX))) return d;
  return {
    ...d,
    layers: d.layers.map((l) => (l === layer ? { ...l, strokes: l.strokes.filter((s) => !s.id.startsWith(GRID_PREFIX)) } : l)),
  };
}

/** The perspective detected from the guides on the perspective layer, for snapping; null without one. */
export function pagePerspective(d: Drawing): Perspective | null {
  const layer = perspectiveLayer(d);
  if (!layer) return null;
  const r = detectPerspective(layer.strokes, d);
  return r.ok ? r.perspective : null;
}
