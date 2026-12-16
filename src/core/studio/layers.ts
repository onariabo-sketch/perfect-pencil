/**
 * Drawing layers (stage 2C). Pure functions: each returns a new drawing, or
 * the same object when nothing changes (so no empty undo step is recorded).
 */

import {
  BLEND_MODES,
  FIRST_LAYER_ID,
  MAX_LAYER_NAME_LENGTH,
  MAX_LAYERS,
  NEUTRAL_ADJUST,
  newLayer,
  type BlendMode,
  type LayerAdjust,
  type Drawing,
  type Layer,
  type LegacyDrawing,
} from './types';

/** Opens a drawing saved before layers existed: its strokes become the first layer. */
export function normalizeDrawing(d: Drawing | LegacyDrawing, firstLayerName: string): Drawing {
  if ('layers' in d) {
    if (d.layers.some((l) => l.id === d.activeLayerId)) return d;
    return { ...d, activeLayerId: d.layers[d.layers.length - 1]!.id };
  }
  const { strokes, ...rest } = d;
  return { ...rest, layers: [newLayer(FIRST_LAYER_ID, firstLayerName, strokes)], activeLayerId: FIRST_LAYER_ID };
}

/** The layer that receives strokes (the top one if the id is stale). */
export function activeLayer(d: Drawing): Layer {
  return d.layers.find((l) => l.id === d.activeLayerId) ?? d.layers[d.layers.length - 1]!;
}

export type DrawBlock = 'locked' | 'hidden' | null;

/** Why the active layer can't take a stroke, or null when it can. */
export function drawBlock(d: Drawing): DrawBlock {
  const layer = activeLayer(d);
  if (layer.locked) return 'locked';
  if (!layer.visible) return 'hidden';
  return null;
}

export const canAddLayer = (d: Drawing) => d.layers.length < MAX_LAYERS;
export const canRemoveLayer = (d: Drawing) => d.layers.length > 1;

/** First default name not in use: "Capa 2", "Capa 3"… (`nameFor` builds the text). */
export function nextLayerName(d: Drawing, nameFor: (n: number) => string): string {
  const used = new Set(d.layers.map((l) => l.name));
  let n = d.layers.length + 1;
  while (used.has(nameFor(n))) n++;
  return nameFor(n);
}

/** Adds an empty layer right above the active one and makes it active. */
export function addLayer(d: Drawing, id: string, name: string): Drawing {
  if (!canAddLayer(d) || d.layers.some((l) => l.id === id)) return d;
  const at = d.layers.indexOf(activeLayer(d)) + 1;
  const layers = [...d.layers.slice(0, at), newLayer(id, cleanName(name) || id), ...d.layers.slice(at)];
  return { ...d, layers, activeLayerId: id };
}

/** Removes a layer (never the last one). The layer below becomes active, or the new bottom one. */
export function removeLayer(d: Drawing, id: string): Drawing {
  const at = d.layers.findIndex((l) => l.id === id);
  if (at < 0 || !canRemoveLayer(d)) return d;
  const layers = d.layers.filter((l) => l.id !== id);
  const activeLayerId = d.activeLayerId === id ? layers[Math.max(0, at - 1)]!.id : d.activeLayerId;
  return { ...d, layers, activeLayerId };
}

/** Moves a layer to position `to` (0 = bottom). */
export function moveLayer(d: Drawing, id: string, to: number): Drawing {
  const from = d.layers.findIndex((l) => l.id === id);
  const target = Math.max(0, Math.min(d.layers.length - 1, Math.round(to)));
  if (from < 0 || from === target) return d;
  const layers = [...d.layers];
  const [layer] = layers.splice(from, 1);
  layers.splice(target, 0, layer!);
  return { ...d, layers };
}

export const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, MAX_LAYER_NAME_LENGTH).trim();

/** Renames a layer; an empty name is ignored. */
export function renameLayer(d: Drawing, id: string, name: string): Drawing {
  const clean = cleanName(name);
  return clean ? updateLayer(d, id, { name: clean }) : d;
}

export const setLayerVisible = (d: Drawing, id: string, visible: boolean) => updateLayer(d, id, { visible });
export const setLayerLocked = (d: Drawing, id: string, locked: boolean) => updateLayer(d, id, { locked });

/** Opacity is kept between 0 and 1, in steps of 1 %. */
export function setLayerOpacity(d: Drawing, id: string, opacity: number): Drawing {
  if (!Number.isFinite(opacity)) return d;
  return updateLayer(d, id, { opacity: Math.round(Math.max(0, Math.min(1, opacity)) * 100) / 100 });
}

/** Sets how a layer mixes with the ones under it (`normal` is stored as absent, like older layers). */
export function setLayerBlend(d: Drawing, id: string, blend: BlendMode): Drawing {
  if (!BLEND_MODES.includes(blend)) return d;
  const layer = d.layers.find((l) => l.id === id);
  if (!layer || (layer.blend ?? 'normal') === blend) return d;
  const next: Layer = { ...layer, blend };
  if (blend === 'normal') delete next.blend;
  return { ...d, layers: d.layers.map((l) => (l.id === id ? next : l)) };
}

/** Sets a layer's colour adjustment; values are kept in range, and a neutral one is stored as absent. */
export function setLayerAdjust(d: Drawing, id: string, adjust: LayerAdjust): Drawing {
  const layer = d.layers.find((l) => l.id === id);
  if (!layer || ![adjust.hue, adjust.saturation, adjust.brightness].every(Number.isFinite)) return d;
  const clean: LayerAdjust = {
    hue: Math.round(Math.max(-180, Math.min(180, adjust.hue))),
    saturation: Math.round(Math.max(0, Math.min(200, adjust.saturation))),
    brightness: Math.round(Math.max(0, Math.min(200, adjust.brightness))),
  };
  const old = layer.adjust ?? NEUTRAL_ADJUST;
  if (old.hue === clean.hue && old.saturation === clean.saturation && old.brightness === clean.brightness) return d;
  const next: Layer = { ...layer, adjust: clean };
  if (isNeutral(clean)) delete next.adjust;
  return { ...d, layers: d.layers.map((l) => (l.id === id ? next : l)) };
}

export const isNeutral = (a: LayerAdjust | undefined) =>
  !a || (a.hue === 0 && a.saturation === 100 && a.brightness === 100);

/** Turns a layer into a clipping layer or back (false is stored as absent). */
export function setLayerClipped(d: Drawing, id: string, clipped: boolean): Drawing {
  const layer = d.layers.find((l) => l.id === id);
  if (!layer || (layer.clipped ?? false) === clipped) return d;
  const next: Layer = { ...layer, clipped };
  if (!clipped) delete next.clipped;
  return { ...d, layers: d.layers.map((l) => (l.id === id ? next : l)) };
}

/**
 * Layers grouped for drawing, bottom to top: each group is a base layer and
 * the clipping layers right above it. A clipping layer with no base under it
 * (the bottom layer) draws as a normal layer.
 */
export function clipGroups<T extends Pick<Layer, 'clipped'>>(layers: readonly T[]): T[][] {
  const groups: T[][] = [];
  for (const layer of layers) {
    const last = groups[groups.length - 1];
    if (layer.clipped && last) last.push(layer);
    else groups.push([layer]);
  }
  return groups;
}

export function setActiveLayer(d: Drawing, id: string): Drawing {
  if (d.activeLayerId === id || !d.layers.some((l) => l.id === id)) return d;
  return { ...d, activeLayerId: id };
}

function updateLayer(d: Drawing, id: string, patch: Partial<Omit<Layer, 'id' | 'strokes'>>): Drawing {
  const layer = d.layers.find((l) => l.id === id);
  if (!layer) return d;
  const changed = (Object.keys(patch) as (keyof typeof patch)[]).some((k) => layer[k] !== patch[k]);
  if (!changed) return d;
  return { ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
}

/** Replaces the active layer's strokes. */
export function withActiveStrokes(d: Drawing, strokes: Layer['strokes']): Drawing {
  const target = activeLayer(d);
  return { ...d, layers: d.layers.map((l) => (l === target ? { ...l, strokes } : l)) };
}
