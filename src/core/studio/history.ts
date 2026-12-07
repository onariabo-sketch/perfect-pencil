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

export const addStroke = (d: Drawing, stroke: Stroke): Drawing => ({
  ...d,
  strokes: [...d.strokes, stroke],
});

export const clearDrawing = (d: Drawing): Drawing => ({ ...d, strokes: [] });
