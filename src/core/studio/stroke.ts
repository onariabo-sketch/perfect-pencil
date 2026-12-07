import type { Stroke, StrokePoint } from './types';

/** Thinnest share of the nominal width at zero pressure. */
const MIN_PRESSURE_SHARE = 0.15;

/**
 * Width of a stroke at one point. Pen strokes follow pressure (with a floor so
 * a light touch still shows); mouse and touch draw at the nominal width.
 */
export function widthAt(stroke: Pick<Stroke, 'size' | 'pressure'>, p: number): number {
  if (!stroke.pressure) return stroke.size;
  const clamped = Math.min(1, Math.max(0, p));
  return stroke.size * (MIN_PRESSURE_SHARE + (1 - MIN_PRESSURE_SHARE) * clamped);
}

/** Pointer type → whether its pressure is meaningful. Mouse reports a fixed 0.5. */
export const usesPressure = (pointerType: string) => pointerType === 'pen';

/**
 * Adds a sample unless it is closer than `minStep` page units to the last
 * one (keeps strokes light without losing shape). Returns true if added.
 */
export function appendPoint(points: StrokePoint[], next: StrokePoint, minStep: number): boolean {
  const last = points[points.length - 1];
  if (last && Math.hypot(next.x - last.x, next.y - last.y) < minStep) {
    // Keep the strongest pressure seen at this spot.
    if (next.p > last.p) last.p = next.p;
    return false;
  }
  points.push(next);
  return true;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Bounding box of a stroke including its half width. */
export function strokeBounds(stroke: Stroke): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of stroke.points) {
    const r = widthAt(stroke, pt.p) / 2;
    minX = Math.min(minX, pt.x - r);
    minY = Math.min(minY, pt.y - r);
    maxX = Math.max(maxX, pt.x + r);
    maxY = Math.max(maxY, pt.y + r);
  }
  return { minX, minY, maxX, maxY };
}
