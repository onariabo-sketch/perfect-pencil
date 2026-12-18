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
import { nodeShapes } from './panels';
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

/** A rectangle on the page: a panel's bounds, or the whole page. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const pageBox = (page: { width: number; height: number }): Box => ({ x0: 0, y0: 0, x1: page.width, y1: page.height });
const boxCentre = (b: Box): Vec => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });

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
/** A meeting point farther than this many page sizes from the page counts as infinitely far (parallel lines). */
const FAR_PAGES = 25;
/** Guides whose directions differ by less than this are drawn as parallel, even if they would meet far away. */
const PARALLEL_SPREAD = 1.5 * deg;
/** Lines this close to vertical, when parallel, are the verticals of 1 and 2-point perspective. */
const VERTICAL_ANGLE = 12 * deg;

/** Share of a hand-drawn line's length left out at each end when finding its direction (a pen's hook as it lifts). */
const END_TRIM = 0.08;

/**
 * Fits a straight line to a stroke (least squares); null when the stroke is too
 * short or too curved. The direction comes from the middle of the stroke, so a
 * little hook where the pen lands or lifts doesn't turn it.
 */
export function guideOf(s: Pick<Stroke, 'points'>, minLength: number): Guide | null {
  const all = s.points;
  if (all.length < 2) return null;
  // Points of the middle stretch, by distance along the stroke.
  const run = [0];
  for (let i = 1; i < all.length; i++) run.push(run[i - 1]! + Math.hypot(all[i]!.x - all[i - 1]!.x, all[i]!.y - all[i - 1]!.y));
  const total = run[run.length - 1]!;
  let pts = all.filter((_, i) => run[i]! >= total * END_TRIM && run[i]! <= total * (1 - END_TRIM));
  if (pts.length < 2) pts = all;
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
  for (const p of all) {
    const dx = p.x - mx;
    const dy = p.y - my;
    const along = dx * dir.x + dy * dir.y;
    lo = Math.min(lo, along);
    hi = Math.max(hi, along);
  }
  for (const p of pts) wobble = Math.max(wobble, Math.abs((p.x - mx) * -dir.y + (p.y - my) * dir.x));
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

/** A guide points at a vanishing point when its direction misses it by less than this. */
const POINT_TOLERANCE = 4 * deg;
/** A guide belongs to the vertical (or horizontal) family when it is this close to it. */
const AXIS_TOLERANCE = 3 * deg;
/**
 * A vanishing point may sit at a guide's end (a road drawn all the way to its
 * point), but not along it: it must lie past this share of the half-length.
 */
const NEAR_END = 0.85;
/** Price of each vanishing point in a reading, in guides left unexplained. */
const POINT_PRICE = 0.9;
/** Most guides used to propose meeting points (the longest ones). */
const PROPOSERS = 18;
/** Meeting points farther than this many page sizes are read as parallel lines, not as a point. */
const POINT_PAGES = 6;
const VERTICAL: Vec = { x: 0, y: 1 };
const HORIZONTAL: Vec = { x: 1, y: 0 };

/** How far a guide is from pointing at `at` (radians); Infinity when `at` lies along the guide itself. */
function pointMiss(g: Guide, at: Vec): number {
  const w = sub(at, g.mid);
  const along = w.x * g.dir.x + w.y * g.dir.y;
  if (Math.abs(along) < (g.length / 2) * NEAR_END) return Infinity;
  return Math.acos(Math.min(1, Math.abs(along) / (len(w) || 1)));
}
const axisMiss = (g: Guide, axis: Vec) => Math.acos(Math.min(1, Math.abs(g.dir.x * axis.x + g.dir.y * axis.y)));

interface Reading {
  points: Vec[];
  cost: number;
  /** The guides each point explains. */
  groups: Guide[][];
}

/** The families of parallel lines a reading with `points` allows besides its points. */
function axesFor(points: readonly Vec[]): Vec[] {
  if (points.length === 1) return [HORIZONTAL, VERTICAL];
  if (points.length === 2) {
    const d = unit(sub(points[1]!, points[0]!));
    return Math.abs(d.y) > Math.sin(45 * deg) ? [HORIZONTAL] : [VERTICAL];
  }
  return [];
}

/** How unlikely the points are as a perspective, whatever the guides say (a tilted horizon, say). */
function oddness(points: readonly Vec[]): number {
  if (points.length < 2) return 0;
  const tiltOf = (a: Vec, b: Vec) => Math.asin(Math.min(1, Math.abs(unit(sub(b, a)).y)));
  if (points.length === 2) {
    const tilt = tiltOf(points[0]!, points[1]!);
    // Level: a horizon (a slight tilt costs a little). Upright: one point on it and the one where verticals meet.
    return tilt > 60 * deg ? 0.3 : Math.min(1.5, (tilt / (8 * deg)) ** 2);
  }
  let flattest = Infinity;
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) flattest = Math.min(flattest, tiltOf(points[i]!, points[j]!));
  return Math.min(1.5, (flattest / (8 * deg)) ** 2);
}

/** Scores a reading: each guide costs up to 1 by how badly its best point or family explains it. */
function readingOf(points: Vec[], guides: readonly Guide[]): Reading | null {
  const axes = axesFor(points);
  const groups: Guide[][] = points.map(() => []);
  let cost = POINT_PRICE * points.length + oddness(points);
  for (const g of guides) {
    let best = 1;
    let owner = -1;
    points.forEach((at, i) => {
      const m = pointMiss(g, at);
      if (m >= POINT_TOLERANCE) return;
      const c = (m / POINT_TOLERANCE) ** 2;
      if (c < best) {
        best = c;
        owner = i;
      }
    });
    for (const a of axes) {
      const m = axisMiss(g, a);
      if (m < AXIS_TOLERANCE && (m / AXIS_TOLERANCE) ** 2 < best) {
        best = (m / AXIS_TOLERANCE) ** 2;
        owner = -1;
      }
    }
    cost += best;
    if (owner >= 0) groups[owner]!.push(g);
  }
  // Every point needs two guides of its own.
  if (groups.some((gr) => gr.length < 2)) return null;
  return { points, cost, groups };
}

/** The reading with its points moved to where their own guides meet best. */
function refined(r: Reading, guides: readonly Guide[], far: number, centre: Vec): Reading {
  const points = r.points.map((at, i) => {
    const vp = refine(r.groups[i]!, { finite: true, at, lines: 0 }, far, centre);
    return vp.finite ? vp.at : at;
  });
  const again = readingOf(points, guides);
  return again && again.cost <= r.cost + 1e-9 ? again : r;
}

/**
 * Finds the vanishing points that explain the guides best. It weighs readings
 * with one, two and three points (each guide pointing at a point, or along the
 * verticals or horizontals that reading allows), so even two lines per point
 * are enough, and a point may sit right at the end of the lines that reach it.
 */
export function vanishingPoints(guides: readonly Guide[], page: { width: number; height: number }, area: Box = pageBox(page)): VanishingPoint[] {
  const centre = boxCentre(area);
  const far = Math.max(page.width, page.height) * FAR_PAGES;
  if (guides.length < 2) return [];
  const reach = Math.max(page.width, page.height) * POINT_PAGES;
  const proposers = [...guides].sort((a, b) => b.length - a.length).slice(0, PROPOSERS);
  const candidates: Vec[] = [];
  for (let i = 0; i < proposers.length; i++)
    for (let j = i + 1; j < proposers.length; j++) {
      const m = meet(proposers[i]!, proposers[j]!, far, centre);
      if (!m.finite || len(sub(m.at, centre)) > reach) continue;
      if (pointMiss(proposers[i]!, m.at) === Infinity || pointMiss(proposers[j]!, m.at) === Infinity) continue;
      const d = len(sub(m.at, centre));
      if (candidates.some((c) => len(sub(c, m.at)) < Math.max(10, d * 0.01))) continue;
      candidates.push(m.at);
    }

  let best: Reading | null = null;
  const consider = (r: Reading | null) => {
    if (r && (!best || r.cost < best.cost)) best = r;
  };
  const singles: Reading[] = [];
  for (const c of candidates) {
    const r = readingOf([c], guides);
    if (r) singles.push(r);
  }
  const pairs: Reading[] = [];
  for (let i = 0; i < candidates.length; i++)
    for (let j = i + 1; j < candidates.length; j++) {
      const r = readingOf([candidates[i]!, candidates[j]!], guides);
      if (r) pairs.push(r);
    }
  const top = (list: Reading[], n: number) => [...list].sort((a, b) => a.cost - b.cost).slice(0, n);
  // Two lines toward a far point barely converge, so where they cross is shaky. The horizon is level on most
  // pages: also try the second point where each guide crosses the horizon of a good first point.
  for (const one of top(singles, 8)) {
    const at = one.points[0]!;
    for (const g of guides) {
      if (Math.abs(g.dir.y) < Math.sin(2 * deg)) continue;
      const t = (at.y - g.mid.y) / g.dir.y;
      const p = { x: g.mid.x + g.dir.x * t, y: at.y };
      if (len(sub(p, centre)) > reach || len(sub(p, at)) < Math.max(page.width, page.height) * 0.1) continue;
      if (pointMiss(g, p) === Infinity) continue;
      const r = readingOf([at, p], guides);
      if (r) pairs.push(r);
    }
  }
  const triples: Reading[] = [];
  for (const p of top(pairs, 25))
    for (const c of candidates) {
      if (p.points.includes(c)) continue;
      const r = readingOf([...p.points, c], guides);
      if (r) triples.push(r);
    }
  for (const list of [singles, pairs, triples]) for (const r of top(list, 5)) consider(refined(r, guides, far, centre));

  const chosen = best as Reading | null;
  if (!chosen) {
    // No point explains two guides: all parallel, or too few to tell.
    const d0 = guides[0]!.dir;
    const parallel = guides.every((g) => axisMiss(g, d0) < 3 * deg);
    return parallel ? [refine(guides, { finite: false, dir: d0, lines: 0 }, far, centre)] : [];
  }
  return chosen.points.map((at, i) => ({ finite: true as const, at, lines: chosen.groups[i]!.length }));
}

/**
 * Reads the guides and decides the kind of perspective:
 * - 1 point: one meeting point (the rest of the lines are parallel);
 * - 2 points: two meeting points on the horizon, verticals parallel;
 * - 3 points: also a third, above or below, where the verticals meet.
 */
export function detectPerspective(strokes: readonly Stroke[], page: { width: number; height: number }, area: Box = pageBox(page)): Detection {
  const guides = guidesOf(strokes, page);
  if (guides.length < 2) return { ok: false, reason: 'few', guides: guides.length };
  const vps = vanishingPoints(guides, page, area);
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
    const centreY = boxCentre(area).y;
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
  return clipToBox(at, dir, pageBox(page));
}

/** The part of the line through `at` along `dir` inside the box, or null. */
function clipToBox(at: Vec, dir: Vec, box: Box): [Vec, Vec] | null {
  let lo = -Infinity;
  let hi = Infinity;
  const axes: [number, number, number, number][] = [
    [at.x, dir.x, box.x0, box.x1],
    [at.y, dir.y, box.y0, box.y1],
  ];
  for (const [p, d, min, max] of axes) {
    if (Math.abs(d) < 1e-12) {
      if (p < min || p > max) return null;
      continue;
    }
    const t1 = (min - p) / d;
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

/** Like `clipToBox`, but only the half-line from `from` (a ray leaving a vanishing point). */
function clipRay(from: Vec, dir: Vec, box: Box): [Vec, Vec] | null {
  const seg = clipToBox(from, dir, box);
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
export function perspectiveGrid(
  p: Perspective,
  page: { width: number; height: number },
  newId: () => string,
  area: Box = pageBox(page),
  panelId?: string,
): Stroke[] {
  const out: Stroke[] = [];
  const add = (seg: [Vec, Vec] | null, color = GRID_COLOR, size = GRID_SIZE) => {
    if (!seg) return;
    const s = segmentStroke(GRID_PREFIX + newId(), seg, color, size);
    if (panelId) s.panelId = panelId;
    out.push(s);
  };
  const box = area;
  const centre = boxCentre(box);
  const corners = [
    { x: box.x0, y: box.y0 },
    { x: box.x1, y: box.y0 },
    { x: box.x1, y: box.y1 },
    { x: box.x0, y: box.y1 },
  ];

  const dirs: Vec[] = [];
  for (const vp of p.points) {
    if (!vp.finite) {
      dirs.push(vp.dir);
      continue;
    }
    const { at } = vp;
    const inside = at.x >= box.x0 && at.x <= box.x1 && at.y >= box.y0 && at.y <= box.y1;
    if (inside) {
      for (let i = 0; i < RAYS; i++) {
        const a = (i / RAYS) * Math.PI * 2;
        add(clipRay(at, { x: Math.cos(a), y: Math.sin(a) }, box));
      }
      continue;
    }
    // Spread the rays over the angle the page takes up as seen from the point.
    const toCentre = Math.atan2(centre.y - at.y, centre.x - at.x);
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
      add(clipRay(at, { x: Math.cos(a), y: Math.sin(a) }, box));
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
      add(clipToBox({ x: n.x * k, y: n.y * k }, d, box));
    }
  }

  add(clipToBox(p.horizon.at, p.horizon.dir, box), HORIZON_COLOR, HORIZON_SIZE);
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

/** One panel's (or the whole page's, `panelId` undefined) reading of its guides. */
export interface AreaDetection {
  panelId?: string;
  detection: Detection;
}

/** A panel's bounds on the page (the page itself for none, or a panel that is gone). */
function areaOf(d: Drawing, panelId: string | undefined): Box {
  const poly = panelId && d.layer0 ? nodeShapes(d.layer0, d).get(panelId) : undefined;
  if (!poly?.length) return pageBox(d);
  return {
    x0: Math.min(...poly.map((p) => p.x)),
    y0: Math.min(...poly.map((p) => p.y)),
    x1: Math.max(...poly.map((p) => p.x)),
    y1: Math.max(...poly.map((p) => p.y)),
  };
}

/**
 * Reads the guides panel by panel: guides drawn inside a panel give that
 * panel its own perspective (each panel is its own shot); guides drawn with
 * no panel (a page without Capa Cero) give the whole page one.
 */
export function detectAreas(d: Drawing): AreaDetection[] {
  const layer = perspectiveLayer(d);
  if (!layer) return [];
  const byArea = new Map<string, Stroke[]>();
  for (const s of layer.strokes) {
    if (s.tool !== 'brush' || s.id.startsWith(GRID_PREFIX)) continue;
    const key = s.panelId ?? '';
    byArea.set(key, [...(byArea.get(key) ?? []), s]);
  }
  return [...byArea].map(([key, strokes]) => {
    const panelId = key || undefined;
    return { ...(panelId ? { panelId } : {}), detection: detectPerspective(strokes, d, areaOf(d, panelId)) };
  });
}

/** Replaces the grids on the perspective layer: one for each panel (or the page) whose guides show a perspective. */
export function applyGrid(d: Drawing, newId: () => string): Drawing {
  const layer = perspectiveLayer(d);
  if (!layer || layer.locked) return d;
  const guides = layer.strokes.filter((s) => !s.id.startsWith(GRID_PREFIX));
  const grid = detectAreas(d).flatMap((a) =>
    a.detection.ok ? perspectiveGrid(a.detection.perspective, d, newId, areaOf(d, a.panelId), a.panelId) : [],
  );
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

/** Each panel's perspective (key: panel id, or '' for the whole page). */
export function pagePerspectives(d: Drawing): Map<string, Perspective> {
  const out = new Map<string, Perspective>();
  for (const a of detectAreas(d)) if (a.detection.ok) out.set(a.panelId ?? '', a.detection.perspective);
  return out;
}

/** The perspective that rules a panel: its own, else the page's; null without one. */
export function perspectiveIn(all: ReadonlyMap<string, Perspective>, panelId: string | undefined): Perspective | null {
  return (panelId ? all.get(panelId) : undefined) ?? all.get('') ?? null;
}

/**
 * The perspective detected from the guides on the perspective layer, for a
 * panel (its own, else the page's) or, with no panel given, the page's (or
 * the first panel's when only panels have one); null without one.
 */
export function pagePerspective(d: Drawing, panelId?: string): Perspective | null {
  const all = pagePerspectives(d);
  return perspectiveIn(all, panelId) ?? (panelId === undefined ? ([...all.values()][0] ?? null) : null);
}
