/**
 * Editing finished strokes: select with a lasso, then move, scale, rotate,
 * flip, delete or push them around (warp). Strokes are vectors, so every
 * change is exact: scaling up never blurs and can be undone step by step.
 */

import { activeLayer, drawBlock, withActiveStrokes } from './layers';
import { strokeBounds, type Bounds } from './stroke';
import { MAX_SIZE, MIN_SIZE, type Drawing, type Stroke } from './types';
import type { Vec } from './view';

/** Even-odd rule: true when `p` is inside the closed polygon. */
export function pointInPolygon(p: Vec, poly: readonly Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Share of a stroke's points that must fall inside the lasso to select it. */
const SELECT_SHARE = 0.5;

/** Ids of the active layer's brush strokes that the lasso takes in (erasers stay where they are). */
export function strokesInLasso(d: Drawing, lasso: readonly Vec[]): string[] {
  if (lasso.length < 3) return [];
  return activeLayer(d)
    .strokes.filter((s) => {
      if (s.tool !== 'brush') return false;
      const inside = s.points.filter((p) => pointInPolygon(p, lasso)).length;
      return inside > 0 && inside >= s.points.length * SELECT_SHARE;
    })
    .map((s) => s.id);
}

/** Bounds around the given strokes of the active layer, or null when none is found. */
export function selectionBounds(d: Drawing, ids: ReadonlySet<string>): Bounds | null {
  let b: Bounds | null = null;
  for (const s of activeLayer(d).strokes) {
    if (!ids.has(s.id)) continue;
    const sb = strokeBounds(s);
    b = b
      ? { minX: Math.min(b.minX, sb.minX), minY: Math.min(b.minY, sb.minY), maxX: Math.max(b.maxX, sb.maxX), maxY: Math.max(b.maxY, sb.maxY) }
      : sb;
  }
  return b;
}

/** A 2D affine transform [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Matrix = [number, number, number, number, number, number];

export const apply = (m: Matrix, p: Vec): Vec => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] });

/**
 * Move by (dx, dy), then scale by (sx, sy) and rotate by `angle` radians
 * around `center` (a point of the selection before the move).
 */
export function transformMatrix(center: Vec, dx: number, dy: number, sx: number, sy: number, angle: number): Matrix {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const a = cos * sx;
  const b = sin * sx;
  const c = -sin * sy;
  const d = cos * sy;
  // Keep the centre fixed, then move.
  const e = center.x - (a * center.x + c * center.y) + dx;
  const f = center.y - (b * center.x + d * center.y) + dy;
  return [a, b, c, d, e, f];
}

const isIdentity = (m: Matrix) => m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;

/** A stroke moved by a transform; its width follows the scale (within the brush limits). */
export function transformStroke(s: Stroke, m: Matrix): Stroke {
  const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  return {
    ...s,
    size: Math.max(MIN_SIZE, Math.min(MAX_SIZE, s.size * scale)),
    points: s.points.map((p) => ({ ...apply(m, p), p: p.p, t: p.t })),
  };
}

/** Applies a transform to the selected strokes of the active layer (no change on a locked or hidden layer). */
export function transformSelection(d: Drawing, ids: ReadonlySet<string>, m: Matrix): Drawing {
  if (drawBlock(d) || ids.size === 0 || isIdentity(m)) return d;
  const layer = activeLayer(d);
  let changed = false;
  const strokes = layer.strokes.map((s) => {
    if (!ids.has(s.id)) return s;
    changed = true;
    return transformStroke(s, m);
  });
  return changed ? withActiveStrokes(d, strokes) : d;
}

/** Removes the selected strokes from the active layer. */
export function deleteSelection(d: Drawing, ids: ReadonlySet<string>): Drawing {
  if (drawBlock(d) || ids.size === 0) return d;
  const layer = activeLayer(d);
  const strokes = layer.strokes.filter((s) => !ids.has(s.id));
  return strokes.length === layer.strokes.length ? d : withActiveStrokes(d, strokes);
}

/** Copies the selected strokes on top of the layer, shifted by (dx, dy). Returns the drawing and the new ids. */
export function duplicateSelection(
  d: Drawing,
  ids: ReadonlySet<string>,
  dx: number,
  dy: number,
  newId: () => string,
): { drawing: Drawing; ids: string[] } {
  if (drawBlock(d) || ids.size === 0) return { drawing: d, ids: [] };
  const layer = activeLayer(d);
  const copies = layer.strokes
    .filter((s) => ids.has(s.id))
    .map((s) => ({ ...transformStroke(s, [1, 0, 0, 1, dx, dy]), id: newId() }));
  if (copies.length === 0) return { drawing: d, ids: [] };
  return { drawing: withActiveStrokes(d, [...layer.strokes, ...copies]), ids: copies.map((s) => s.id) };
}

/**
 * Warp: pushes the points near `at` along `delta`, strongest at the centre and
 * fading to nothing at `radius` (like smudging wet clay). Strokes it doesn't
 * reach are returned as they are. Erasers move too, so erased gaps follow the line.
 */
export function pushStrokes(strokes: readonly Stroke[], at: Vec, delta: Vec, radius: number): Stroke[] {
  if (radius <= 0 || (delta.x === 0 && delta.y === 0)) return [...strokes];
  const r2 = radius * radius;
  return strokes.map((s) => {
    let moved = false;
    const points = s.points.map((p) => {
      const dx = p.x - at.x;
      const dy = p.y - at.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r2) return p;
      moved = true;
      const fall = 1 - Math.sqrt(d2) / radius;
      const k = fall * fall;
      return { ...p, x: p.x + delta.x * k, y: p.y + delta.y * k };
    });
    return moved ? { ...s, points } : s;
  });
}
