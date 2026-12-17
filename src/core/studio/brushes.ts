/**
 * Brush presets. Every preset draws from the same stored data (points with
 * pressure), so a stroke keeps its look when reopened, undone or backed up,
 * and older strokes (no `brush` field) still draw as `round`.
 *
 * Variable-width outlines come from perfect-freehand (MIT licence,
 * https://github.com/steveruizok/perfect-freehand); the settings below are
 * our own.
 */

import { getStroke, type StrokeOptions } from 'perfect-freehand';
import type { BrushKind, Stroke } from './types';

/** How a preset reaches the canvas. */
export type PaintStyle =
  /** Round-capped segments, painted a few at a time while drawing (round brush and eraser). */
  | 'segments'
  /** One filled outline for the whole stroke, repainted whole while drawing. */
  | 'outline'
  /** Soft dots along the path, painted a few at a time while drawing. */
  | 'stamps';

interface Preset {
  style: PaintStyle;
  /** Opacity of the whole stroke (1 = solid). */
  alpha: number;
  /** Outline settings (style 'outline' only). */
  outline?: Omit<StrokeOptions, 'size' | 'simulatePressure' | 'last'>;
  /** Paper grain shows through the stroke. */
  grain?: boolean;
}

const PRESETS: Record<BrushKind, Preset> = {
  round: { style: 'segments', alpha: 1 },
  ink: {
    style: 'outline',
    alpha: 1,
    outline: {
      thinning: 0.7,
      smoothing: 0.6,
      streamline: 0.35,
      start: { taper: true, cap: true },
      end: { taper: true, cap: true },
    },
  },
  pencil: {
    style: 'outline',
    alpha: 0.9,
    grain: true,
    outline: {
      thinning: 0.35,
      smoothing: 0.4,
      streamline: 0.3,
      start: { taper: 6, cap: true },
      end: { taper: 6, cap: true },
    },
  },
  marker: {
    style: 'outline',
    alpha: 0.5,
    outline: { thinning: 0, smoothing: 0.5, streamline: 0.35, start: { cap: true }, end: { cap: true } },
  },
  airbrush: { style: 'stamps', alpha: 1 },
};

/** Preset a stroke draws with: the eraser and older strokes are `round`. */
export const brushOf = (stroke: Pick<Stroke, 'tool' | 'brush'>): BrushKind =>
  stroke.tool === 'eraser' ? 'round' : (stroke.brush ?? 'round');

type StrokeLook = Pick<Stroke, 'tool' | 'brush' | 'opacity'>;

/** Colour opacity the user chose for the stroke (1 = solid); the eraser always erases fully. */
export const opacityOf = (stroke: Pick<Stroke, 'tool' | 'opacity'>): number =>
  stroke.tool === 'eraser' ? 1 : (stroke.opacity ?? 1);

/**
 * Outline used by a see-through round stroke. Round segments overlap at every
 * joint, which would show as darker beads once the colour is see-through, so
 * such a stroke is filled once as an outline instead.
 */
const ROUND_OUTLINE: Preset['outline'] = {
  thinning: 0.5,
  smoothing: 0.5,
  streamline: 0.3,
  start: { cap: true },
  end: { cap: true },
};

const seeThroughRound = (stroke: StrokeLook): boolean => brushOf(stroke) === 'round' && opacityOf(stroke) < 1;

export const paintStyle = (stroke: StrokeLook): PaintStyle =>
  seeThroughRound(stroke) ? 'outline' : PRESETS[brushOf(stroke)].style;
/** Opacity of the whole stroke: the preset's own opacity times the one the user chose. */
export const strokeAlpha = (stroke: StrokeLook): number => PRESETS[brushOf(stroke)].alpha * opacityOf(stroke);
export const hasGrain = (stroke: Pick<Stroke, 'tool' | 'brush'>): boolean => PRESETS[brushOf(stroke)].grain === true;

/**
 * Outline polygon of an 'outline' stroke, in page units. `last` marks a
 * finished stroke (its end is tapered); a live stroke is drawn with `last` false.
 */
export function outlineOf(stroke: Stroke, last: boolean): [number, number][] {
  const round = seeThroughRound(stroke);
  const outline = round ? { ...ROUND_OUTLINE, thinning: stroke.pressure ? 0.5 : 0 } : PRESETS[brushOf(stroke)].outline;
  const pts = stroke.points.map((pt) => [pt.x, pt.y, pt.p]);
  return getStroke(pts, {
    ...outline,
    size: stroke.size,
    // Mouse and touch have no pressure: the width follows the speed instead
    // (a round brush keeps an even width, as it does when solid).
    simulatePressure: !stroke.pressure && (outline?.thinning ?? 0) > 0,
    last,
  }) as [number, number][];
}

export interface Stamp {
  x: number;
  y: number;
  /** Radius in page units. */
  r: number;
  /** Opacity at the centre (0–1). */
  a: number;
}

/** Share of the brush size between two airbrush dots. */
const STAMP_SPACING = 0.12;
/** Opacity of one dot at full pressure; dots overlap, so colour builds up. */
const STAMP_ALPHA = 0.08;

/**
 * Airbrush dots along the stroke, evenly spaced from its start. Only the dots
 * on segments from point `from` on are returned, so a live stroke paints just
 * what is new; the result never depends on how the stroke was split.
 */
export function stampsOf(stroke: Stroke, from = 0): Stamp[] {
  const pts = stroke.points;
  const out: Stamp[] = [];
  if (pts.length === 0) return out;
  const spacing = Math.max(0.5, stroke.size * STAMP_SPACING);
  const opacity = opacityOf(stroke);
  const dot = (x: number, y: number, p: number): Stamp => {
    const pressure = stroke.pressure ? Math.min(1, Math.max(0, p)) : 0.7;
    return { x, y, r: (stroke.size / 2) * (0.5 + 0.5 * pressure), a: STAMP_ALPHA * (0.25 + 0.75 * pressure) * opacity };
  };
  if (from === 0) out.push(dot(pts[0]!.x, pts[0]!.y, pts[0]!.p));
  // Distance travelled since the last dot.
  let carried = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let at = spacing - carried;
    while (at <= len) {
      const f = len === 0 ? 0 : at / len;
      if (i >= from) out.push(dot(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.p + (b.p - a.p) * f));
      at += spacing;
    }
    carried = len - (at - spacing);
  }
  return out;
}
