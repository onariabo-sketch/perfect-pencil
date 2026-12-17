import { activeLayer, drawBlock, withActiveStrokes } from './layers';
import type { Drawing, Stroke } from './types';

/** Undo/redo over whole drawings. Strokes are shared between states, so each step is cheap. */
export interface History {
  past: Drawing[];
  present: Drawing;
  future: Drawing[];
}

export const MAX_STEPS = 200;

export const startHistory = (present: Drawing): History => ({
  past: [],
  present,
  future: [],
});

export function commit(h: History, next: Drawing): History {
  if (next === h.present) return h;
  return {
    past: [...h.past, h.present].slice(-MAX_STEPS),
    present: next,
    future: [],
  };
}

export function undo(h: History): History {
  const previous = h.past[h.past.length - 1];
  if (!previous) return h;
  return {
    past: h.past.slice(0, -1),
    present: previous,
    future: [h.present, ...h.future],
  };
}

export function redo(h: History): History {
  const [next, ...rest] = h.future;
  if (!next) return h;
  return { past: [...h.past, h.present], present: next, future: rest };
}

export const canUndo = (h: History) => h.past.length > 0;
export const canRedo = (h: History) => h.future.length > 0;

/** Adds a stroke to the active layer. A locked or hidden layer takes none. */
export function addStroke(d: Drawing, stroke: Stroke): Drawing {
  if (drawBlock(d)) return d;
  return withActiveStrokes(d, [...activeLayer(d).strokes, stroke]);
}

/** Adds several strokes at once (a stroke and its mirror image): one undo step. */
export function addStrokes(d: Drawing, strokes: readonly Stroke[]): Drawing {
  if (drawBlock(d) || strokes.length === 0) return d;
  return withActiveStrokes(d, [...activeLayer(d).strokes, ...strokes]);
}

/** "Clear layer": empties the active layer (unless it is locked). */
export function clearDrawing(d: Drawing): Drawing {
  const layer = activeLayer(d);
  if (layer.locked || layer.strokes.length === 0) return d;
  return withActiveStrokes(d, []);
}
