/**
 * Canvas view transform: page units → screen pixels.
 *   screen = page * scale + offset
 */
export interface View {
  scale: number;
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Vec {
  x: number;
  y: number;
}

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 8;

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export const toPage = (v: View, p: Vec): Vec => ({
  x: (p.x - v.x) / v.scale,
  y: (p.y - v.y) / v.scale,
});

export const toScreen = (v: View, p: Vec): Vec => ({
  x: p.x * v.scale + v.x,
  y: p.y * v.scale + v.y,
});

/** A tall strip is fitted as if it were this many widths long, so its top fills the view. */
export const STRIP_FIT_RATIO = 1.5;

/**
 * Whole page visible and centred, with a margin in screen pixels. A page more
 * than twice as tall as wide (webtoon strip) would shrink to a sliver: its top
 * is shown instead, centred across and scrolled to the start.
 */
export function fitPage(viewport: Size, page: Size, margin = 24): View {
  const fitWidth = (viewport.width - margin * 2) / page.width;
  if (page.height > page.width * 2) {
    const scale = clampScale(Math.min(fitWidth, (viewport.height - margin * 2) / (page.width * STRIP_FIT_RATIO)));
    return { scale, x: (viewport.width - page.width * scale) / 2, y: margin };
  }
  const scale = clampScale(Math.min(fitWidth, (viewport.height - margin * 2) / page.height));
  return {
    scale,
    x: (viewport.width - page.width * scale) / 2,
    y: (viewport.height - page.height * scale) / 2,
  };
}

/** Zooms by `factor` keeping the page point under `anchor` (screen px) fixed. */
export function zoomAt(v: View, factor: number, anchor: Vec): View {
  const scale = clampScale(v.scale * factor);
  const k = scale / v.scale;
  return {
    scale,
    x: anchor.x - (anchor.x - v.x) * k,
    y: anchor.y - (anchor.y - v.y) * k,
  };
}

export const panBy = (v: View, dx: number, dy: number): View => ({
  ...v,
  x: v.x + dx,
  y: v.y + dy,
});

const mid = (a: Vec, b: Vec): Vec => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Two-finger pinch: the page point that was under the fingers' midpoint stays
 * under the new midpoint, and the scale follows the change in finger distance.
 */
export function pinch(v: View, before: [Vec, Vec], after: [Vec, Vec]): View {
  const d0 = dist(before[0], before[1]);
  const d1 = dist(after[0], after[1]);
  const m0 = mid(before[0], before[1]);
  const m1 = mid(after[0], after[1]);
  const zoomed = d0 > 0 ? zoomAt(v, d1 / d0, m0) : v;
  return panBy(zoomed, m1.x - m0.x, m1.y - m0.y);
}

/** Largest wheel delta used for one zoom step (a mouse notch is ~100, a trackpad pinch a few units). */
const WHEEL_ZOOM_CLAMP = 50;
const WHEEL_ZOOM_RATE = 0.005;

/** Wheel: Ctrl/pinch-trackpad zooms around the cursor; plain wheel pans. */
export function wheel(v: View, e: { deltaX: number; deltaY: number; ctrlKey: boolean }, anchor: Vec): View {
  if (e.ctrlKey) {
    const delta = Math.max(-WHEEL_ZOOM_CLAMP, Math.min(WHEEL_ZOOM_CLAMP, e.deltaY));
    return zoomAt(v, Math.exp(-delta * WHEEL_ZOOM_RATE), anchor);
  }
  return panBy(v, -e.deltaX, -e.deltaY);
}

/** Whether any part of the page shows inside a viewport of this size. */
export function pageVisible(v: View, page: Size, viewport: Size): boolean {
  const left = v.x;
  const top = v.y;
  const right = v.x + page.width * v.scale;
  const bottom = v.y + page.height * v.scale;
  return right > 0 && bottom > 0 && left < viewport.width && top < viewport.height;
}
