/**
 * Layer 0 (Capa Cero): gestural paneling.
 *
 * The page is split by cuts the artist sketches freehand. Each cut is
 * recognised as a straight line or a circular arc and splits the panel(s) it
 * runs through. Panels are never stored as polygons: the layer keeps a tree of
 * splits and every shape is derived from it, so removing a cut merges its two
 * panels back and moving a cut's handle reshapes its neighbours.
 */
import type { Vec } from './view';

export interface LineCut {
  /** Shared by every split one gesture made, so moving a handle moves them together. */
  id: string;
  kind: 'line';
  a: Vec;
  b: Vec;
}

/** Circle through a, m, b; `m` lies on the drawn arc between the ends. */
export interface ArcCut {
  id: string;
  kind: 'arc';
  a: Vec;
  m: Vec;
  b: Vec;
}

export type Cut = LineCut | ArcCut;
export type CutHandle = 'a' | 'm' | 'b';

export interface PanelLeaf {
  kind: 'panel';
  id: string;
  /** Scene of the Screen 1 narrative this panel shows. */
  sceneId?: string;
}

export interface PanelSplit {
  kind: 'split';
  id: string;
  cut: Cut;
  /** Left of a line (a→b), or inside an arc's circle. */
  inside: PanelNode;
  outside: PanelNode;
}

export type PanelNode = PanelLeaf | PanelSplit;

export interface Layer0 {
  /** Page margin around all panels, page units. */
  margin: number;
  /** Full width of the white gap between panels, page units. */
  gutter: number;
  root: PanelNode;
}

export type ReadingDirection = 'rtl' | 'ltr';

export const DEFAULT_MARGIN = 90;
export const DEFAULT_GUTTER = 40;
export const MAX_GUTTER = 120;

export const emptyLayer0 = (id: string): Layer0 => ({
  margin: DEFAULT_MARGIN,
  gutter: DEFAULT_GUTTER,
  root: { kind: 'panel', id },
});

// ---------------------------------------------------------------- geometry

type Poly = Vec[];

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a: Vec, b: Vec) => a.x * b.y - a.y * b.x;
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

export function signedArea(poly: Poly): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    s += p.x * q.y - q.x * p.y;
  }
  return s / 2;
}

export const area = (poly: Poly) => Math.abs(signedArea(poly));

export function centroid(poly: Poly): Vec {
  const a = signedArea(poly);
  if (Math.abs(a) < 1e-9) {
    const n = Math.max(1, poly.length);
    return {
      x: poly.reduce((s, p) => s + p.x, 0) / n,
      y: poly.reduce((s, p) => s + p.y, 0) / n,
    };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const k = p.x * q.y - q.x * p.y;
    cx += (p.x + q.x) * k;
    cy += (p.y + q.y) * k;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

/** Ray casting; points on the edge may fall either way. */
export function contains(poly: Poly, p: Vec): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export interface Circle {
  c: Vec;
  r: number;
}

/** Circle through three points, or null when they are (nearly) collinear. */
export function circleThrough(a: Vec, b: Vec, c: Vec): Circle | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  const scale = Math.max(dist(a, b), dist(b, c), dist(a, c), 1);
  if (Math.abs(d) < 1e-6 * scale * scale) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const center = {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
  return { c: center, r: dist(center, a) };
}

/** Arcs whose circle is this many times the page are treated as lines. */
const MAX_RADIUS = 1e6;

/** The cut as a region: > 0 on the inside side, < 0 on the outside side. */
function sideFn(cut: Cut): (p: Vec) => number {
  if (cut.kind === 'arc') {
    const circle = circleThrough(cut.a, cut.m, cut.b);
    if (circle && circle.r < MAX_RADIUS) return (p) => circle.r - dist(p, circle.c);
  }
  const d = sub(cut.b, cut.a);
  const len = Math.hypot(d.x, d.y) || 1;
  return (p) => cross(d, sub(p, cut.a)) / len;
}

/** Parameters t in (0, 1) where segment a→b crosses the cut's boundary, in order. */
function crossings(circle: Circle | null, a: Vec, b: Vec, fa: number, fb: number): number[] {
  if (!circle) return fa >= 0 !== fb >= 0 ? [fa / (fa - fb)] : [];
  const d = sub(b, a);
  const g = sub(a, circle.c);
  const A = d.x * d.x + d.y * d.y;
  const B = 2 * (g.x * d.x + g.y * d.y);
  const C = g.x * g.x + g.y * g.y - circle.r * circle.r;
  const disc = B * B - 4 * A * C;
  if (A === 0 || disc <= 0) return [];
  const q = Math.sqrt(disc);
  return [(-B - q) / (2 * A), (-B + q) / (2 * A)].filter((t) => t > 0 && t < 1);
}

/** Points of the circle from e to n (exclusive), going the way that runs inside `poly`. */
function arcBetween(circle: Circle, e: Vec, n: Vec, poly: Poly): Vec[] {
  const t0 = Math.atan2(e.y - circle.c.y, e.x - circle.c.x);
  const t1 = Math.atan2(n.y - circle.c.y, n.x - circle.c.x);
  let ccw = t1 - t0;
  while (ccw <= 0) ccw += Math.PI * 2;
  const cw = ccw - Math.PI * 2;
  const at = (t: number): Vec => ({
    x: circle.c.x + circle.r * Math.cos(t),
    y: circle.c.y + circle.r * Math.sin(t),
  });
  const sweep = contains(poly, at(t0 + ccw / 2)) ? ccw : cw;
  const steps = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 45)));
  const out: Vec[] = [];
  for (let i = 1; i < steps; i++) out.push(at(t0 + (sweep * i) / steps));
  return out;
}

/** The part of `poly` on one side of the cut (`keep` 1 = inside, -1 = outside). */
export function clipByCut(poly: Poly, cut: Cut, keep: 1 | -1): Poly {
  if (poly.length < 3) return [];
  const side = sideFn(cut);
  const f = (p: Vec) => keep * side(p);
  const circle = cut.kind === 'arc' ? circleThrough(cut.a, cut.m, cut.b) : null;
  const curved = circle !== null && circle.r < MAX_RADIUS;
  const out: Vec[] = [];
  let lastExit: Vec | null = null;
  let firstEntry: Vec | null = null;
  const join = (from: Vec, to: Vec) => {
    if (curved) out.push(...arcBetween(circle, from, to, poly));
  };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const fa = f(a);
    let inside = fa >= 0;
    if (inside) out.push(a);
    for (const t of crossings(curved ? circle : null, a, b, fa, f(b))) {
      const x = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      if (inside) {
        out.push(x);
        lastExit = x;
      } else {
        if (lastExit) {
          join(lastExit, x);
          lastExit = null;
        } else firstEntry = x;
        out.push(x);
      }
      inside = !inside;
    }
  }
  if (lastExit && firstEntry) join(lastExit, firstEntry);
  return out.length >= 3 ? out : [];
}

/** Offsets every edge of a closed polygon inward by d and joins neighbours again. */
function offsetOnce(pts: Poly, d: number, orient: number): Poly {
  const n = pts.length;
  const normals: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const u = sub(pts[(i + 1) % n]!, pts[i]!);
    const len = Math.hypot(u.x, u.y);
    normals.push({ x: (-u.y / len) * orient, y: (u.x / len) * orient });
  }
  return pts.map((p, j) => {
    const n0 = normals[(j - 1 + n) % n]!;
    const n1 = normals[j]!;
    // Offset lines meet at p + d·(n0 + n1)/(1 + n0·n1); sharp corners are capped.
    const dot = n0.x * n1.x + n0.y * n1.y;
    const k = d / Math.max(1 + dot, 0.25);
    return { x: p.x + (n0.x + n1.x) * k, y: p.y + (n0.y + n1.y) * k };
  });
}

/**
 * Shrinks a polygon by `d` (half the gutter). Edges too short to survive the
 * offset (they would flip, e.g. where an arc meets a straight side) are merged
 * into their neighbour and the offset is tried again; a panel too thin for the
 * gutter returns [].
 */
export function inset(poly: Poly, d: number): Poly {
  const pts: Vec[] = [];
  for (const p of poly) {
    const last = pts[pts.length - 1];
    if (!last || dist(last, p) > 1e-6) pts.push(p);
  }
  if (pts.length > 1 && dist(pts[0]!, pts[pts.length - 1]!) <= 1e-6) pts.pop();
  if (pts.length < 3) return [];
  if (d <= 0) return pts;
  const orient = signedArea(pts) > 0 ? 1 : -1;
  while (pts.length >= 3) {
    const out = offsetOnce(pts, d, orient);
    const n = pts.length;
    let flipped = -1;
    for (let i = 0; i < n && flipped < 0; i++) {
      const u = sub(pts[(i + 1) % n]!, pts[i]!);
      const w = sub(out[(i + 1) % n]!, out[i]!);
      if (u.x * w.x + u.y * w.y < 0) flipped = i;
    }
    if (flipped < 0) return signedArea(out) * orient > 0 ? out : [];
    pts.splice((flipped + 1) % n, 1);
  }
  return [];
}

const pageRect = (page: { width: number; height: number }, margin: number): Poly => [
  { x: margin, y: margin },
  { x: page.width - margin, y: margin },
  { x: page.width - margin, y: page.height - margin },
  { x: margin, y: page.height - margin },
];

/** Outline of every node (panels and splits) before the gutter is applied. */
export function nodeShapes(layer: Layer0, page: { width: number; height: number }): Map<string, Poly> {
  const shapes = new Map<string, Poly>();
  const walk = (node: PanelNode, poly: Poly) => {
    shapes.set(node.id, poly);
    if (node.kind === 'split') {
      walk(node.inside, clipByCut(poly, node.cut, 1));
      walk(node.outside, clipByCut(poly, node.cut, -1));
    }
  };
  walk(layer.root, pageRect(page, layer.margin));
  return shapes;
}

export function leaves(node: PanelNode): PanelLeaf[] {
  return node.kind === 'panel' ? [node] : [...leaves(node.inside), ...leaves(node.outside)];
}

export function splits(node: PanelNode): PanelSplit[] {
  return node.kind === 'panel' ? [] : [node, ...splits(node.inside), ...splits(node.outside)];
}

// ---------------------------------------------------------- reading order

interface Placed {
  id: string;
  poly: Poly;
}

/** Panels share a row when they overlap vertically by at least this share of the shorter one. */
const ROW_OVERLAP = 0.5;

/**
 * Reading order by rows, top to bottom. A panel joins the current row when it
 * overlaps the row's band enough (a tall panel shares the row of the first
 * panel beside it; the halves of a diagonal do not). Rows run right to left in
 * manga and left to right otherwise.
 */
export function readingOrder(panels: Placed[], direction: ReadingDirection): string[] {
  const info = panels
    .filter((p) => p.poly.length >= 3)
    .map((p) => ({
      id: p.id,
      c: centroid(p.poly),
      top: Math.min(...p.poly.map((v) => v.y)),
      bottom: Math.max(...p.poly.map((v) => v.y)),
    }))
    .sort((a, b) => a.c.y - b.c.y);
  const rows: { top: number; bottom: number; items: typeof info }[] = [];
  for (const p of info) {
    const row = rows[rows.length - 1];
    if (row) {
      const overlap = Math.min(row.bottom, p.bottom) - Math.max(row.top, p.top);
      const shorter = Math.min(row.bottom - row.top, p.bottom - p.top);
      if (shorter > 0 && overlap >= ROW_OVERLAP * shorter) {
        row.items.push(p);
        row.bottom = Math.min(row.bottom, p.bottom);
        continue;
      }
    }
    rows.push({ top: p.top, bottom: p.bottom, items: [p] });
  }
  const sign = direction === 'rtl' ? -1 : 1;
  return rows.flatMap((row) => row.items.sort((a, b) => sign * (a.c.x - b.c.x)).map((p) => p.id));
}

export interface PanelShape {
  id: string;
  sceneId?: string;
  /** 1-based reading position. */
  number: number;
  /** Outline before the gutter (for picking). */
  outline: Poly;
  /** Visible panel: outline minus half the gutter. The clipping mask. */
  inner: Poly;
}

export function layoutPanels(
  layer: Layer0,
  page: { width: number; height: number },
  direction: ReadingDirection,
  shapes = nodeShapes(layer, page),
): PanelShape[] {
  const list = leaves(layer.root).map((leaf) => ({ leaf, poly: shapes.get(leaf.id) ?? [] }));
  const order = readingOrder(
    list.map((x) => ({ id: x.leaf.id, poly: x.poly })),
    direction,
  );
  const half = layer.gutter / 2;
  return list
    .filter((x) => x.poly.length >= 3)
    .map((x) => ({
      id: x.leaf.id,
      sceneId: x.leaf.sceneId,
      number: order.indexOf(x.leaf.id) + 1,
      outline: x.poly,
      inner: inset(x.poly, half),
    }))
    .sort((a, b) => a.number - b.number);
}

/** Panel under a page point, if any. */
export function panelAt(panels: PanelShape[], p: Vec): PanelShape | undefined {
  return panels.find((s) => contains(s.outline, p));
}

// ------------------------------------------------------------ recognition

export type Recognition =
  | { ok: true; kind: 'line'; a: Vec; b: Vec }
  | { ok: true; kind: 'arc'; a: Vec; m: Vec; b: Vec }
  | { ok: false; reason: 'short' | 'shape' };

/** RMS distance from the best line, as a share of the stroke's length, that still reads as straight. */
export const LINE_TOLERANCE = 0.035;
/** RMS distance from the best circle, as a share of its radius, that still reads as an arc. */
export const ARC_TOLERANCE = 0.06;
/** An arc must turn at least this much (radians) to count as one. */
export const MIN_ARC_SWEEP = (35 * Math.PI) / 180;

function fitLine(pts: Vec[]) {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of pts) {
    sxx += (p.x - mx) ** 2;
    syy += (p.y - my) ** 2;
    sxy += (p.x - mx) * (p.y - my);
  }
  const angle = Math.atan2(2 * sxy, sxx - syy) / 2;
  const u = { x: Math.cos(angle), y: Math.sin(angle) };
  let rms = 0;
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pts) {
    const dx = p.x - mx;
    const dy = p.y - my;
    rms += cross(u, { x: dx, y: dy }) ** 2;
    const along = dx * u.x + dy * u.y;
    lo = Math.min(lo, along);
    hi = Math.max(hi, along);
  }
  rms = Math.sqrt(rms / n);
  const project = (p: Vec): Vec => {
    const along = (p.x - mx) * u.x + (p.y - my) * u.y;
    return { x: mx + u.x * along, y: my + u.y * along };
  };
  return { rms, length: hi - lo, project };
}

/** Algebraic (Kåsa) circle fit. */
function fitCircle(pts: Vec[]): Circle | null {
  // Solve for D, E, F in x² + y² + Dx + Ey + F = 0 by least squares.
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  let sz = 0;
  let sxz = 0;
  let syz = 0;
  const n = pts.length;
  for (const p of pts) {
    const z = p.x * p.x + p.y * p.y;
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    syy += p.y * p.y;
    sxy += p.x * p.y;
    sz += z;
    sxz += p.x * z;
    syz += p.y * z;
  }
  const m = [
    [sxx, sxy, sx],
    [sxy, syy, sy],
    [sx, sy, n],
  ];
  const rhs = [-sxz, -syz, -sz];
  const det3 = (a: number[][]) =>
    a[0]![0]! * (a[1]![1]! * a[2]![2]! - a[1]![2]! * a[2]![1]!) -
    a[0]![1]! * (a[1]![0]! * a[2]![2]! - a[1]![2]! * a[2]![0]!) +
    a[0]![2]! * (a[1]![0]! * a[2]![1]! - a[1]![1]! * a[2]![0]!);
  const det = det3(m);
  if (Math.abs(det) < 1e-12) return null;
  const col = (k: number) => m.map((row, i) => row.map((v, j) => (j === k ? rhs[i]! : v)));
  const D = det3(col(0)) / det;
  const E = det3(col(1)) / det;
  const F = det3(col(2)) / det;
  const c = { x: -D / 2, y: -E / 2 };
  const r2 = c.x * c.x + c.y * c.y - F;
  if (!(r2 > 0)) return null;
  return { c, r: Math.sqrt(r2) };
}

function pathLength(pts: Vec[]) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1]!, pts[i]!);
  return s;
}

/**
 * Reads a freehand stroke as a straight cut or an arc. `minLength` is in the
 * stroke's units (strokes shorter than that are taps or slips).
 */
export function recognizeCut(pts: Vec[], minLength: number): Recognition {
  if (pts.length < 2 || pathLength(pts) < minLength) return { ok: false, reason: 'short' };
  const line = fitLine(pts);
  if (line.rms <= LINE_TOLERANCE * line.length) {
    return { ok: true, kind: 'line', a: line.project(pts[0]!), b: line.project(pts[pts.length - 1]!) };
  }
  const circle = fitCircle(pts);
  if (!circle) return { ok: false, reason: 'shape' };
  let rms = 0;
  for (const p of pts) rms += (dist(p, circle.c) - circle.r) ** 2;
  rms = Math.sqrt(rms / pts.length);
  // Unwrapped angle swept from the first point to the last.
  let sweep = 0;
  let prev = Math.atan2(pts[0]!.y - circle.c.y, pts[0]!.x - circle.c.x);
  const start = prev;
  for (const p of pts.slice(1)) {
    const t = Math.atan2(p.y - circle.c.y, p.x - circle.c.x);
    let dt = t - prev;
    if (dt > Math.PI) dt -= Math.PI * 2;
    if (dt < -Math.PI) dt += Math.PI * 2;
    sweep += dt;
    prev = t;
  }
  if (rms > ARC_TOLERANCE * circle.r || Math.abs(sweep) < MIN_ARC_SWEEP || Math.abs(sweep) > Math.PI * 2) {
    return { ok: false, reason: 'shape' };
  }
  const on = (t: number): Vec => ({
    x: circle.c.x + circle.r * Math.cos(t),
    y: circle.c.y + circle.r * Math.sin(t),
  });
  return { ok: true, kind: 'arc', a: on(start), m: on(start + sweep / 2), b: on(start + sweep) };
}

// ------------------------------------------------------------------ edits

/** Each new panel must keep at least this share of the panel area it was cut from. */
export const MIN_PIECE_SHARE = 0.04;
/** A stroke counts for a panel when at least this share of its samples falls inside. */
const STROKE_SHARE = 0.2;

function mapNode(node: PanelNode, fn: (n: PanelNode) => PanelNode | undefined): PanelNode {
  const replaced = fn(node);
  if (replaced) return replaced;
  if (node.kind === 'panel') return node;
  const inside = mapNode(node.inside, fn);
  const outside = mapNode(node.outside, fn);
  return inside === node.inside && outside === node.outside ? node : { ...node, inside, outside };
}

/**
 * Splits every panel the stroke runs through (or the panel under its middle)
 * with the recognised cut. Returns null when no panel would be split into two
 * real panels.
 */
export function applyCut(
  layer: Layer0,
  page: { width: number; height: number },
  cut: Cut,
  stroke: Vec[],
  newId: () => string,
): Layer0 | null {
  const shapes = nodeShapes(layer, page);
  const all = leaves(layer.root);
  const mid = stroke[Math.floor(stroke.length / 2)]!;
  const targets = all.filter((leaf) => {
    const poly = shapes.get(leaf.id) ?? [];
    if (poly.length < 3) return false;
    if (contains(poly, mid)) return true;
    const inside = stroke.filter((p) => contains(poly, p)).length;
    return inside / stroke.length >= STROKE_SHARE;
  });
  const splitsMade = new Map<string, PanelSplit>();
  for (const leaf of targets) {
    const poly = shapes.get(leaf.id)!;
    const whole = area(poly);
    const a = clipByCut(poly, cut, 1);
    const b = clipByCut(poly, cut, -1);
    if (area(a) < whole * MIN_PIECE_SHARE || area(b) < whole * MIN_PIECE_SHARE) continue;
    // A new panel keeps the scene of the panel it was cut from.
    const child = (): PanelLeaf =>
      leaf.sceneId ? { kind: 'panel', id: newId(), sceneId: leaf.sceneId } : { kind: 'panel', id: newId() };
    splitsMade.set(leaf.id, { kind: 'split', id: newId(), cut, inside: child(), outside: child() });
  }
  if (splitsMade.size === 0) return null;
  return { ...layer, root: mapNode(layer.root, (n) => splitsMade.get(n.id)) };
}

/** Removes a panel by removing the cut that made it: its neighbour takes the space back. */
export function removePanel(layer: Layer0, panelId: string): Layer0 {
  const root = mapNode(layer.root, (n) => {
    if (n.kind !== 'split') return undefined;
    if (n.inside.kind === 'panel' && n.inside.id === panelId) return n.outside;
    if (n.outside.kind === 'panel' && n.outside.id === panelId) return n.inside;
    return undefined;
  });
  return root === layer.root ? layer : { ...layer, root };
}

/** Moves one handle of a cut (every split made by that gesture follows). */
export function moveCutHandle(layer: Layer0, cutId: string, handle: CutHandle, to: Vec): Layer0 {
  const moves = (cut: Cut) => cut.id === cutId && (handle !== 'm' || cut.kind === 'arc');
  const fix = (n: PanelNode): PanelNode => {
    if (n.kind === 'panel') return n;
    const inside = fix(n.inside);
    const outside = fix(n.outside);
    const cut = moves(n.cut) ? ({ ...n.cut, [handle]: { x: to.x, y: to.y } } as Cut) : n.cut;
    return inside === n.inside && outside === n.outside && cut === n.cut ? n : { ...n, cut, inside, outside };
  };
  const root = fix(layer.root);
  return root === layer.root ? layer : { ...layer, root };
}

export function setPanelScene(layer: Layer0, panelId: string, sceneId: string | undefined): Layer0 {
  const root = mapNode(layer.root, (n) => {
    if (n.kind !== 'panel' || n.id !== panelId) return undefined;
    return sceneId ? { kind: 'panel', id: n.id, sceneId } : { kind: 'panel', id: n.id };
  });
  return { ...layer, root };
}

export const setGutter = (layer: Layer0, gutter: number): Layer0 => ({
  ...layer,
  gutter: Math.min(MAX_GUTTER, Math.max(0, gutter)),
});

/** Distinct cuts with their handles, for drawing and dragging. */
export function cutsOf(layer: Layer0): Cut[] {
  const seen = new Map<string, Cut>();
  for (const s of splits(layer.root)) if (!seen.has(s.cut.id)) seen.set(s.cut.id, s.cut);
  return [...seen.values()];
}
