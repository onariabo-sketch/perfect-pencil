import type { TextBalloon } from './lettering';
import type { Figure } from './mannequin';
/**
 * Scene Studio (Screen 2) drawing model. Strokes are kept as vectors (input
 * points with pressure), never as pixels, so every stroke stays editable and
 * undo is exact.
 */

import type { Layer0 } from './panels';

export type StrokeTool = 'brush' | 'eraser';

/**
 * How a brush stroke looks. Absent on strokes saved before brush presets
 * existed, which draw as `round`.
 * - round: solid line, width follows pressure (the original brush).
 * - ink: inking pen with thin, tapered ends and a strong pressure response.
 * - pencil: thin grainy graphite line.
 * - marker: flat, see-through colour of even width.
 * - airbrush: soft spray that builds up where it passes again.
 */
export type BrushKind = 'round' | 'ink' | 'pencil' | 'marker' | 'airbrush';
export const BRUSH_KINDS: readonly BrushKind[] = ['round', 'ink', 'pencil', 'marker', 'airbrush'];

/** How a layer mixes with the layers under it. Absent on older layers, which use `normal`. */
export type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';
export const BLEND_MODES: readonly BlendMode[] = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten'];

/**
 * Colour adjustment of a whole layer, applied when the layers are combined
 * (the strokes keep their own colours, so it can always be undone or reset).
 */
export interface LayerAdjust {
  /** Hue turn in degrees, -180 to 180. */
  hue: number;
  /** Percent: 0 is grey, 100 unchanged, 200 doubled. */
  saturation: number;
  /** Percent: 0 is black, 100 unchanged, 200 doubled. */
  brightness: number;
}
export const NEUTRAL_ADJUST: LayerAdjust = { hue: 0, saturation: 100, brightness: 100 };

/** Stabilizer levels: 0 is off; each level lets the pointer run that much further ahead of the line. */
export const STABILIZER_MAX = 10;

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
  /** Brush preset of a brush stroke; absent means `round`. Ignored by the eraser. */
  brush?: BrushKind;
  /** Opacity of the colour (MIN_OPACITY to 1); absent means solid. Ignored by the eraser. */
  opacity?: number;
}

/** Faintest colour opacity a brush can use. */
export const MIN_OPACITY = 0.05;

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
  /** How the layer mixes with the ones under it; absent means `normal`. */
  blend?: BlendMode;
  /** Colour adjustment; absent means none. */
  adjust?: LayerAdjust;
  /**
   * Clipping layer: it only shows where the nearest non-clipped layer under it
   * has paint (to colour inside the line art without going over). Absent means false.
   */
  clipped?: boolean;
  /** 3D drawing mannequins shown under the layer's strokes (the «Muñecos» layer); absent means none. */
  figures?: Figure[];
  /** Speech balloons and captions shown over the layer's strokes (the «Diálogos» layer); absent means none. */
  texts?: TextBalloon[];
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
export const MAX_LAYERS = 15;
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
