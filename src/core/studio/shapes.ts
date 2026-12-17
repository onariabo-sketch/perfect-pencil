/**
 * Shape tools and symmetry. Shapes are ordinary strokes made of evenly spaced
 * points, so they take the chosen brush and can be erased, warped or moved.
 */

import type { Stroke, StrokePoint } from './types';
import type { Vec } from './view';

export type ShapeKind = 'line' | 'rect' | 'ellipse';

const pt = (x: number, y: number, t: number): StrokePoint => ({ x, y, p: 1, t });

function along(a: Vec, b: Vec, step: number, out: StrokePoint[], skipFirst: boolean) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
  for (let i = skipFirst ? 1 : 0; i <= n; i++) out.push(pt(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, out.length));
}

/**
 * Points of a shape dragged from `a` to `b`, about `step` page units apart.
 * With `constrain` (Shift), lines snap to 45° steps and boxes become squares or circles.
 */
export function shapePoints(kind: ShapeKind, a: Vec, b: Vec, constrain: boolean, step: number): StrokePoint[] {
  let end = b;
  if (constrain && kind === 'line') {
    const ang = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) * (Math.PI / 4);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    end = { x: a.x + Math.cos(ang) * len, y: a.y + Math.sin(ang) * len };
  } else if (constrain) {
    const side = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    end = { x: a.x + Math.sign(b.x - a.x || 1) * side, y: a.y + Math.sign(b.y - a.y || 1) * side };
  }
  const out: StrokePoint[] = [];
  if (kind === 'line') {
    along(a, end, step, out, false);
    return out;
  }
  if (kind === 'rect') {
    const c = [a, { x: end.x, y: a.y }, end, { x: a.x, y: end.y }, a];
    for (let i = 1; i < c.length; i++) along(c[i - 1]!, c[i]!, step, out, i > 1);
    return out;
  }
  const cx = (a.x + end.x) / 2;
  const cy = (a.y + end.y) / 2;
  const rx = Math.abs(end.x - a.x) / 2;
  const ry = Math.abs(end.y - a.y) / 2;
  // Ramanujan's perimeter estimate sets how many points the ellipse needs.
  const per = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const n = Math.max(24, Math.ceil(per / step));
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    out.push(pt(cx + rx * Math.cos(t), cy + ry * Math.sin(t), i));
  }
  return out;
}

/** The stroke reflected across the vertical line x = axis (symmetry drawing). */
export const mirrorStroke = (s: Stroke, axis: number, id: string): Stroke => ({
  ...s,
  id,
  points: s.points.map((p) => ({ ...p, x: 2 * axis - p.x })),
});
