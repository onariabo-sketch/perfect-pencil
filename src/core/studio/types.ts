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

/** One drawing layer. Its strokes (and the eraser) never touch other layers. */
export interface Layer {
  id: string;
  /** Shown in the layers panel ("Capa 1"…); editable. */
  name: string;
  visible: boolean;
  /** A locked layer can't be drawn on or erased. */
  locked: boolean;
  /** 0–1, applied when the layers are combined. */
  opacity: number;
  strokes: Stroke[];
}

export interface Drawing {
  /** Page size in page units, set by the page template (pages made before task 1.3 are A4). */
  width: number;
  height: number;
  /** Bottom to top. Always at least one. */
  layers: Layer[];
  /** Layer that receives new strokes. */
  activeLayerId: string;
  /** Layer 0 panel layout (Manga, Webtoon, Comic, Manhua). Absent until the first cut. Always above every layer. */
  layer0?: Layer0;
}

/** Drawing as saved before stage 2C (one implicit layer). Still read from storage and backups. */
export interface LegacyDrawing {
  width: number;
  height: number;
  strokes: Stroke[];
  layer0?: Layer0;
}

export const PAGE_WIDTH = 2100;
export const PAGE_HEIGHT = 2970;

export const MIN_SIZE = 1;
export const MAX_SIZE = 120;

/** Most drawing layers per page (Capa Cero is separate and doesn't count). */
export const MAX_LAYERS = 8;
export const MAX_LAYER_NAME_LENGTH = 40;
/** Id of the first layer of a new or converted drawing. */
export const FIRST_LAYER_ID = 'layer-1';

export const newLayer = (id: string, name: string, strokes: Stroke[] = []): Layer => ({
  id,
  name,
  visible: true,
  locked: false,
  opacity: 1,
  strokes,
});

/** A blank page with one layer named `firstLayerName`; A4 unless a page size is given (see templates.ts). */
export const emptyDrawing = (
  firstLayerName: string,
  page: { width: number; height: number } = { width: PAGE_WIDTH, height: PAGE_HEIGHT },
): Drawing => ({
  width: page.width,
  height: page.height,
  layers: [newLayer(FIRST_LAYER_ID, firstLayerName)],
  activeLayerId: FIRST_LAYER_ID,
});

/** Brush colours offered in the toolbar (the user can also pick any colour). */
export const PALETTE = ['#16161a', '#ececf1', '#c0392b', '#2e86de', '#27ae60', '#f2c14e'] as const;

/** Preset widths for the quick size buttons. */
export const SIZES = [2, 6, 14, 32] as const;
