/**
 * Drawing rulers: a straight ruler (any angle, with horizontal, diagonal and
 * vertical presets), a circle and an oval. A ruler sits over the page, is
 * moved, turned and resized with a finger, pen or mouse, and pulls a stroke
 * that starts close to it onto its edge. Rulers are a view aid: they are not
 * stored in the drawing. Our own geometry, no library.
 */

export type RulerKind = 'straight' | 'circle' | 'ellipse';
export const RULER_KINDS: readonly RulerKind[] = ['straight', 'circle', 'ellipse'];

export interface Ruler {
  kind: RulerKind;
  /** Centre, in page units. */
  cx: number;
  cy: number;
  /** Turn in radians (0 = horizontal), clockwise as on screen. */
  angle: number;
  /** Half-length of the ruler bar (straight), or the radii (circle: rx = ry). */
  rx: number;
  ry: number;
}

interface Vec {
  x: number;
  y: number;
}

/** Smallest radius or half-length, in page units. */
export const MIN_RULER = 8;

/** Preset turns for the straight ruler, in degrees. */
export const RULER_ANGLES = [0, 45, 90, 135] as const;

const DEG = Math.PI / 180;

/** A ruler of a kind in the middle of the page. */
export function defaultRuler(kind: RulerKind, page: { width: number; height: number }): Ruler {
  const r = Math.min(page.width, page.height) * 0.3;
  return {
    kind,
    cx: page.width / 2,
    cy: page.height / 2,
    angle: 0,
    rx: kind === 'straight' ? r * 1.2 : r,
    ry: kind === 'ellipse' ? r * 0.6 : r,
  };
}

/** Changes the kind, keeping the place, turn and size (a circle takes the larger radius). */
export function withKind(r: Ruler, kind: RulerKind): Ruler {
  if (kind === r.kind) return r;
  if (kind === 'circle') {
    const rad = Math.max(r.rx, r.ry);
    return { ...r, kind, rx: rad, ry: rad };
  }
  if (kind === 'ellipse') return { ...r, kind, ry: r.kind === 'straight' ? r.rx * 0.5 : r.rx * 0.6 };
  return { ...r, kind };
}

/** Point in the ruler's own frame: x along the ruler, y across it. */
export function toLocal(r: Ruler, p: Vec): Vec {
  const dx = p.x - r.cx;
  const dy = p.y - r.cy;
  const c = Math.cos(r.angle);
  const s = Math.sin(r.angle);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

export function fromLocal(r: Ruler, q: Vec): Vec {
  const c = Math.cos(r.angle);
  const s = Math.sin(r.angle);
  return { x: r.cx + q.x * c - q.y * s, y: r.cy + q.x * s + q.y * c };
}

/**
 * How a stroke sits on the ruler: for the straight ruler, its distance across
 * the ruler; for a circle or oval, its size relative to the ruler (1 = on it).
 * A stroke keeps this all along, so it can run beside the edge, not only on it.
 */
export type Grip = number;

/** Distance from a point to the ruler's edge, in page units. */
export function distanceTo(r: Ruler, p: Vec): number {
  const q = toLocal(r, p);
  if (r.kind === 'straight') return Math.abs(q.y);
  const d = Math.hypot(q.x, q.y);
  const k = Math.hypot(q.x / r.rx, q.y / r.ry);
  return k === 0 ? Math.min(r.rx, r.ry) : d * Math.abs(1 - 1 / k);
}

/** The grip of a stroke starting at `p`, or null when it starts too far from the ruler. */
export function gripAt(r: Ruler, p: Vec, reach: number): Grip | null {
  if (distanceTo(r, p) > reach) return null;
  const q = toLocal(r, p);
  return r.kind === 'straight' ? q.y : Math.max(0.01, Math.hypot(q.x / r.rx, q.y / r.ry));
}

/** Pulls a point onto the ruler's edge (or beside it, by the grip). */
export function snapToRuler(r: Ruler, grip: Grip, p: Vec): Vec {
  const q = toLocal(r, p);
  if (r.kind === 'straight') return fromLocal(r, { x: q.x, y: grip });
  const a = Math.atan2(q.y / r.ry, q.x / r.rx);
  return fromLocal(r, { x: Math.cos(a) * r.rx * grip, y: Math.sin(a) * r.ry * grip });
}

/** Snaps a turn to whole steps (15° by default) when within `tolerance`. */
export function snapAngle(angle: number, step = 15 * DEG, tolerance = 3 * DEG): number {
  const n = Math.round(angle / step) * step;
  return Math.abs(n - angle) <= tolerance ? n : angle;
}

/** Turn in whole degrees from 0 to 179 (a straight ruler looks the same turned half round). */
export function shownDegrees(r: Ruler): number {
  const deg = Math.round((r.angle * 180) / Math.PI);
  const period = r.kind === 'straight' ? 180 : 360;
  return ((deg % period) + period) % period;
}

export const setAngleDegrees = (r: Ruler, deg: number): Ruler => ({ ...r, angle: deg * DEG });

/** What a press on the ruler grabs. */
export type RulerPart = 'centre' | 'end' | 'endB' | 'rx' | 'ry' | 'body';

/** Where the handles are, in page units. */
export function handles(r: Ruler): [RulerPart, Vec][] {
  const out: [RulerPart, Vec][] = [['centre', { x: r.cx, y: r.cy }]];
  if (r.kind === 'straight') {
    out.push(['end', fromLocal(r, { x: r.rx, y: 0 })], ['endB', fromLocal(r, { x: -r.rx, y: 0 })]);
  } else {
    out.push(['rx', fromLocal(r, { x: r.rx, y: 0 })]);
    if (r.kind === 'ellipse') out.push(['ry', fromLocal(r, { x: 0, y: r.ry })]);
  }
  return out;
}

/**
 * What a press at `p` grabs: a handle within `reach`, or (when `body` is
 * allowed, as for a finger) the ruler's edge within `reach`. Null otherwise.
 */
export function partAt(r: Ruler, p: Vec, reach: number, body: boolean): RulerPart | null {
  let best: RulerPart | null = null;
  let bestD = reach;
  for (const [part, h] of handles(r)) {
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (d <= bestD) {
      best = part;
      bestD = d;
    }
  }
  if (best) return best;
  if (!body) return null;
  if (r.kind === 'straight') {
    const q = toLocal(r, p);
    return Math.abs(q.y) <= reach && Math.abs(q.x) <= r.rx + reach ? 'body' : null;
  }
  return distanceTo(r, p) <= reach ? 'body' : null;
}

/**
 * Drags a part of the ruler from where the drag started (`from`, the ruler
 * then `base`) to `to`. The centre and the body move it; an end turns it
 * (snapping to 15°) and sets its length; the radius handles set the radii.
 */
export function dragRuler(base: Ruler, part: RulerPart, from: Vec, to: Vec): Ruler {
  if (part === 'centre' || part === 'body') return { ...base, cx: base.cx + to.x - from.x, cy: base.cy + to.y - from.y };
  const dx = to.x - base.cx;
  const dy = to.y - base.cy;
  const len = Math.max(MIN_RULER, Math.hypot(dx, dy));
  if (part === 'ry') {
    const q = toLocal(base, to);
    return { ...base, ry: Math.max(MIN_RULER, Math.abs(q.y)) };
  }
  const turn = Math.atan2(dy, dx) + (part === 'endB' ? Math.PI : 0);
  const angle = snapAngle(turn);
  if (part === 'rx' && base.kind === 'circle') return { ...base, angle, rx: len, ry: len };
  return { ...base, angle, rx: len };
}

/**
 * Two fingers on the ruler: it follows them, turning and growing as they
 * do (the straight ruler only moves and turns).
 */
export function pinchRuler(base: Ruler, from: [Vec, Vec], to: [Vec, Vec]): Ruler {
  const mid = (a: [Vec, Vec]) => ({ x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 });
  const ang = (a: [Vec, Vec]) => Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x);
  const len = (a: [Vec, Vec]) => Math.hypot(a[1].x - a[0].x, a[1].y - a[0].y);
  const m0 = mid(from);
  const m1 = mid(to);
  const turn = ang(to) - ang(from);
  const scale = len(from) > 0 ? len(to) / len(from) : 1;
  // The centre turns and scales about the first midpoint, then follows the fingers.
  const ox = base.cx - m0.x;
  const oy = base.cy - m0.y;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const k = base.kind === 'straight' ? 1 : scale;
  return {
    ...base,
    cx: m1.x + (ox * c - oy * s) * k,
    cy: m1.y + (ox * s + oy * c) * k,
    angle: snapAngle(base.angle + turn),
    rx: Math.max(MIN_RULER, base.rx * k),
    ry: Math.max(MIN_RULER, base.ry * k),
  };
}
