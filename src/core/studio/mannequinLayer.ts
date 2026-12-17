/**
 * The «Muñecos» layer: one layer per page that holds the 3D mannequins.
 * Pure functions, like the other layer helpers: the same drawing comes back
 * when nothing changes, so no empty undo step is recorded.
 */
import { addLayer, moveLayer, setActiveLayer, setLayerOpacity } from './layers';
import { MAX_FIGURES, type Figure } from './mannequin';
import { PERSPECTIVE_LAYER_ID } from './perspective';
import { MAX_LAYERS, type Drawing, type Layer } from './types';

/** Fixed id of the mannequin layer. */
export const MANNEQUIN_LAYER_ID = 'mannequins';
const LAYER_OPACITY = 0.7;

export const mannequinLayer = (d: Drawing): Layer | undefined => d.layers.find((l) => l.id === MANNEQUIN_LAYER_ID);
export const figuresOf = (d: Drawing): readonly Figure[] => mannequinLayer(d)?.figures ?? [];

/** Whether the mannequin layer can be added (it needs a free layer slot). */
export const canAddMannequins = (d: Drawing) => !!mannequinLayer(d) || d.layers.length < MAX_LAYERS;

/**
 * Creates the mannequin layer near the bottom (just above the perspective
 * layer, if there is one), half see-through. The layer the user draws on stays active.
 */
export function openMannequinLayer(d: Drawing, name: string): Drawing {
  if (mannequinLayer(d)) return d;
  const added = addLayer(d, MANNEQUIN_LAYER_ID, name);
  if (added === d) return d;
  const bottom = added.layers.findIndex((l) => l.id === PERSPECTIVE_LAYER_ID) === 0 ? 1 : 0;
  const placed = setLayerOpacity(moveLayer(added, MANNEQUIN_LAYER_ID, bottom), MANNEQUIN_LAYER_ID, LAYER_OPACITY);
  return setActiveLayer(placed, d.activeLayerId);
}

/** Why the mannequins can't change now, or null when they can. */
export function figureBlock(d: Drawing): 'locked' | 'hidden' | null {
  const l = mannequinLayer(d);
  if (!l) return null;
  if (l.locked) return 'locked';
  if (!l.visible) return 'hidden';
  return null;
}

function withFigures(d: Drawing, fn: (figures: readonly Figure[]) => readonly Figure[]): Drawing {
  const layer = mannequinLayer(d);
  if (!layer || layer.locked || !layer.visible) return d;
  const before = layer.figures ?? [];
  const after = fn(before);
  if (after === before) return d;
  return {
    ...d,
    layers: d.layers.map((l) => (l === layer ? { ...l, figures: after.length ? [...after] : undefined } : l)),
  };
}

export const canAddFigure = (d: Drawing) => figuresOf(d).length < MAX_FIGURES;

export function addFigure(d: Drawing, figure: Figure): Drawing {
  return withFigures(d, (fs) => (fs.length >= MAX_FIGURES || fs.some((f) => f.id === figure.id) ? fs : [...fs, figure]));
}

/** Replaces the figure with the same id. */
export function putFigure(d: Drawing, figure: Figure): Drawing {
  return withFigures(d, (fs) => {
    const at = fs.findIndex((f) => f.id === figure.id);
    if (at < 0 || fs[at] === figure) return fs;
    return fs.map((f, i) => (i === at ? figure : f));
  });
}

export function removeFigure(d: Drawing, id: string): Drawing {
  return withFigures(d, (fs) => (fs.some((f) => f.id === id) ? fs.filter((f) => f.id !== id) : fs));
}

/** Puts a figure on top of the others (drawn last). */
export function raiseFigure(d: Drawing, id: string): Drawing {
  return withFigures(d, (fs) => {
    const f = fs.find((x) => x.id === id);
    if (!f || fs[fs.length - 1] === f) return fs;
    return [...fs.filter((x) => x !== f), f];
  });
}
