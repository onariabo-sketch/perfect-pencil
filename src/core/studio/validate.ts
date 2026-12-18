import { isTextBalloon, MAX_TEXTS } from './lettering';
import { isFigure, MAX_FIGURES } from './mannequin';
import { MAX_GUTTER, type Cut, type Layer0, type PanelNode } from './panels';
import { BLEND_MODES, BRUSH_KINDS, MAX_LAYER_NAME_LENGTH, MAX_LAYERS, MAX_SIZE, MIN_OPACITY, MIN_SIZE, type Drawing, type Layer, type LegacyDrawing, type Stroke, type StrokePoint } from './types';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isPoint(v: unknown): v is StrokePoint {
  return isObject(v) && isNum(v.x) && isNum(v.y) && isNum(v.p) && v.p >= 0 && v.p <= 1 && isNum(v.t);
}

export function isStroke(v: unknown): v is Stroke {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    (v.tool === 'brush' || v.tool === 'eraser') &&
    typeof v.color === 'string' &&
    /^#[0-9a-f]{6}$/i.test(v.color) &&
    isNum(v.size) &&
    v.size >= MIN_SIZE &&
    v.size <= MAX_SIZE &&
    typeof v.pressure === 'boolean' &&
    Array.isArray(v.points) &&
    v.points.length > 0 &&
    v.points.every(isPoint) &&
    (v.panelId === undefined || typeof v.panelId === 'string') &&
    (v.brush === undefined || (BRUSH_KINDS as readonly unknown[]).includes(v.brush)) &&
    (v.opacity === undefined || (isNum(v.opacity) && v.opacity >= MIN_OPACITY && v.opacity <= 1))
  );
}

const isPage = (v: Record<string, unknown>) =>
  isNum(v.width) && v.width > 0 && isNum(v.height) && v.height > 0 && (v.layer0 === undefined || isLayer0(v.layer0));

const isAdjust = (v: unknown) =>
  isObject(v) &&
  isNum(v.hue) &&
  v.hue >= -180 &&
  v.hue <= 180 &&
  isNum(v.saturation) &&
  v.saturation >= 0 &&
  v.saturation <= 200 &&
  isNum(v.brightness) &&
  v.brightness >= 0 &&
  v.brightness <= 200;

export function isLayer(v: unknown): v is Layer {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.name === 'string' &&
    v.name.length <= MAX_LAYER_NAME_LENGTH &&
    typeof v.visible === 'boolean' &&
    typeof v.locked === 'boolean' &&
    isNum(v.opacity) &&
    v.opacity >= 0 &&
    v.opacity <= 1 &&
    (v.blend === undefined || (BLEND_MODES as readonly unknown[]).includes(v.blend)) &&
    (v.adjust === undefined || isAdjust(v.adjust)) &&
    (v.clipped === undefined || typeof v.clipped === 'boolean') &&
    (v.figures === undefined ||
      (Array.isArray(v.figures) && v.figures.length <= MAX_FIGURES && v.figures.every(isFigure))) &&
    (v.texts === undefined || (Array.isArray(v.texts) && v.texts.length <= MAX_TEXTS && v.texts.every(isTextBalloon))) &&
    Array.isArray(v.strokes) &&
    v.strokes.every(isStroke)
  );
}

/** Checks a layered drawing (stage 2C onwards) read from a backup file. */
export function isDrawing(v: unknown): v is Drawing {
  if (!isObject(v) || !isPage(v) || !Array.isArray(v.layers)) return false;
  const layers = v.layers;
  if (layers.length < 1 || layers.length > MAX_LAYERS || !layers.every(isLayer)) return false;
  const ids = new Set(layers.map((l) => l.id));
  return ids.size === layers.length && typeof v.activeLayerId === 'string' && ids.has(v.activeLayerId);
}

/** Checks a drawing saved before layers existed (backup versions 2 and earlier). */
export function isLegacyDrawing(v: unknown): v is LegacyDrawing {
  return isObject(v) && isPage(v) && !('layers' in v) && Array.isArray(v.strokes) && v.strokes.every(isStroke);
}

/** Either shape; normalize with `normalizeDrawing` before use. */
export const isAnyDrawing = (v: unknown): v is Drawing | LegacyDrawing => isDrawing(v) || isLegacyDrawing(v);

const isVec = (v: unknown) => isObject(v) && isNum(v.x) && isNum(v.y);

function isCut(v: unknown): v is Cut {
  if (!isObject(v) || typeof v.id !== 'string' || !isVec(v.a) || !isVec(v.b)) return false;
  return v.kind === 'line' || (v.kind === 'arc' && isVec(v.m));
}

/** Deepest split tree accepted from a file (a page never needs more than a few dozen cuts). */
const MAX_DEPTH = 64;

function isNode(v: unknown, depth: number): v is PanelNode {
  if (!isObject(v) || typeof v.id !== 'string' || depth > MAX_DEPTH) return false;
  if (v.kind === 'panel') return v.sceneId === undefined || typeof v.sceneId === 'string';
  return v.kind === 'split' && isCut(v.cut) && isNode(v.inside, depth + 1) && isNode(v.outside, depth + 1);
}

export function isLayer0(v: unknown): v is Layer0 {
  return (
    isObject(v) &&
    isNum(v.margin) &&
    v.margin >= 0 &&
    isNum(v.gutter) &&
    v.gutter >= 0 &&
    v.gutter <= MAX_GUTTER &&
    isNode(v.root, 0)
  );
}
