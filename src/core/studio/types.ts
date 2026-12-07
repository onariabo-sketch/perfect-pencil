/**
 * Scene Studio (Screen 2) drawing model. Strokes are kept as vectors (input
 * points with pressure), never as pixels, so every stroke stays editable and
 * undo is exact.
 */

import type { Layer0 } from './panels';

export type StrokeTool = 'brush' | 'eraser';

/** One input sample in page units. `p` is pressure 0–1; `t` is ms since the stroke began. */
export interface StrokePoint {
  x: number;
  y: number;
  p: number;
  t: number;
}

export interface Stroke {
  id: string;
  tool: StrokeTool;
  /** CSS hex colour (#rrggbb). Ignored by the eraser. */
  color: string;
  /** Nominal width in page units at full pressure. */
  size: number;
  /** True when the width follows the pen pressure (mouse and touch draw at a constant width). */
  pressure: boolean;
  points: StrokePoint[];
  /** Layer 0 panel (or split) the stroke began in; it stays clipped to that shape. */
  panelId?: string;
}

export interface Drawing {
  /** Page size in page units (A4 proportions). */
  width: number;
  height: number;
  strokes: Stroke[];
  /** Layer 0 panel layout (Manga, Webtoon, Comic, Manhua). Absent until the first cut. */
  layer0?: Layer0;
}

export const PAGE_WIDTH = 2100;
export const PAGE_HEIGHT = 2970;

export const MIN_SIZE = 1;
export const MAX_SIZE = 120;

export const emptyDrawing = (): Drawing => ({
  width: PAGE_WIDTH,
  height: PAGE_HEIGHT,
  strokes: [],
});

/** Brush colours offered in the toolbar (the user can also pick any colour). */
export const PALETTE = ['#16161a', '#ececf1', '#c0392b', '#2e86de', '#27ae60', '#f2c14e'] as const;

/** Preset widths for the quick size buttons. */
export const SIZES = [2, 6, 14, 32] as const;
