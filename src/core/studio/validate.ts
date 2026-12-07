import { MAX_GUTTER, type Cut, type Layer0, type PanelNode } from './panels';
import { MAX_SIZE, MIN_SIZE, type Drawing, type Stroke, type StrokePoint } from './types';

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
    (v.panelId === undefined || typeof v.panelId === 'string')
  );
}

/** Checks a drawing read from a backup file before it is stored. */
export function isDrawing(v: unknown): v is Drawing {
  return (
    isObject(v) &&
    isNum(v.width) &&
    v.width > 0 &&
    isNum(v.height) &&
    v.height > 0 &&
    Array.isArray(v.strokes) &&
    v.strokes.every(isStroke) &&
    (v.layer0 === undefined || isLayer0(v.layer0))
  );
}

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
