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
    v.points.every(isPoint)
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
    v.strokes.every(isStroke)
  );
}
