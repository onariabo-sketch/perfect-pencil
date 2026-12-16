import type { StrokePoint } from './types';

/**
 * Stroke stabilizer ("pulled string"): the line follows the pointer like a
 * weight on a string of length `radius`. While the pointer stays within the
 * string's reach the line doesn't move; when it goes further, the line is
 * pulled straight towards it. Small hand shakes are absorbed and curves come
 * out smooth, at the cost of the line trailing the pointer a little.
 *
 * Returns the new line point, or null when the line stays where it is.
 */
export function pull(line: StrokePoint, pointer: StrokePoint, radius: number): StrokePoint | null {
  if (radius <= 0) return pointer;
  const dx = pointer.x - line.x;
  const dy = pointer.y - line.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= radius) return null;
  const k = (dist - radius) / dist;
  return { x: line.x + dx * k, y: line.y + dy * k, p: pointer.p, t: pointer.t };
}

/** Screen pixels of string per stabilizer level. */
export const STABILIZER_PX_PER_LEVEL = 2.5;

/**
 * Points that close the gap between the line and where the pointer was lifted,
 * so a stabilized stroke still ends where the artist stopped. Spaced `step` apart.
 */
export function catchUp(line: StrokePoint, pointer: StrokePoint, step: number): StrokePoint[] {
  const dist = Math.hypot(pointer.x - line.x, pointer.y - line.y);
  if (dist < step || step <= 0) return dist > 0 ? [pointer] : [];
  const n = Math.ceil(dist / step);
  const out: StrokePoint[] = [];
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    out.push({
      x: line.x + (pointer.x - line.x) * f,
      y: line.y + (pointer.y - line.y) * f,
      p: line.p + (pointer.p - line.p) * f,
      t: Math.round(line.t + (pointer.t - line.t) * f),
    });
  }
  return out;
}
