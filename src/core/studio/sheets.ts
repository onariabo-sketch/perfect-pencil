/**
 * "Dibujar esta escena" (task 1.2): each dramatic-curve scene and each
 * storyboard shot can have its own drawing sheet, apart from the project's
 * general page. They live inside the project's drawing record (no Dexie
 * schema change) and travel in the v3 backup as an optional field.
 */

import type { Narrative } from '../narrative/types';
import type { Shot, Storyboard } from '../storyboard/types';
import { normalizeDrawing } from './layers';
import type { Drawing, LegacyDrawing } from './types';
import { isAnyDrawing } from './validate';

export type SheetKind = 'scene' | 'shot';

/** What a sheet belongs to: a narrative scene or a storyboard shot. */
export interface SheetTarget {
  kind: SheetKind;
  id: string;
}

export interface SceneSheet {
  drawing: Drawing;
  /** Marked by the user; the app can't tell inking from sketching on its own. */
  inked: boolean;
  updatedAt: number;
}

/** Sheets of a project, by `sheetKey`. A deleted scene keeps its sheet, so undoing the delete brings the drawing back. */
export type SceneSheets = Record<string, SceneSheet>;

export type SheetStatus = 'notStarted' | 'sketch' | 'inked';

export const sheetKey = (target: SheetTarget) => `${target.kind}:${target.id}`;

export const hasStrokes = (d: Drawing) => d.layers.some((l) => l.strokes.length > 0);

/** No strokes = not started (even if once marked inked); strokes = sketch until the user marks it inked. */
export function sheetStatus(sheet: SceneSheet | undefined): SheetStatus {
  if (!sheet || !hasStrokes(sheet.drawing)) return 'notStarted';
  return sheet.inked ? 'inked' : 'sketch';
}

const KEY = /^(scene|shot):.+$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks the sheets read from a backup file. */
export function isSceneSheets(v: unknown): v is Record<string, { drawing: Drawing | LegacyDrawing; inked: boolean; updatedAt: number }> {
  if (!isObject(v)) return false;
  return Object.entries(v).every(
    ([key, s]) =>
      KEY.test(key) &&
      isObject(s) &&
      isAnyDrawing(s.drawing) &&
      typeof s.inked === 'boolean' &&
      typeof s.updatedAt === 'number' &&
      Number.isFinite(s.updatedAt),
  );
}

/** Opens every sheet's drawing in the layered shape. */
export function normalizeSheets(
  sheets: Record<string, { drawing: Drawing | LegacyDrawing; inked: boolean; updatedAt: number }>,
  firstLayerName: string,
): SceneSheets {
  const out: SceneSheets = {};
  for (const [key, s] of Object.entries(sheets)) {
    out[key] = { ...s, drawing: normalizeDrawing(s.drawing, firstLayerName) };
  }
  return out;
}

/** What the Studio shows above a sheet: the scene or shot it belongs to. */
export type SheetContext =
  | { kind: 'scene'; number: number; title: string; summary: string; tension: number }
  | {
      kind: 'shot';
      /** "2.3": scene 2, shot 3 (same numbering as the shot cards). */
      number: string;
      heading: string | null;
      shot: Shot;
    };

/** Finds the scene or shot of a sheet; undefined when it was deleted. */
export function sheetContext(
  target: SheetTarget,
  narrative: Narrative | undefined,
  storyboard: Storyboard | undefined,
): SheetContext | undefined {
  if (target.kind === 'scene') {
    const i = narrative?.scenes.findIndex((s) => s.id === target.id) ?? -1;
    const scene = narrative?.scenes[i];
    if (!scene) return undefined;
    return { kind: 'scene', number: i + 1, title: scene.title, summary: scene.summary, tension: scene.tension };
  }
  for (const [si, scene] of (storyboard?.scenes ?? []).entries()) {
    const j = scene.shots.findIndex((s) => s.id === target.id);
    if (j >= 0) return { kind: 'shot', number: `${si + 1}.${j + 1}`, heading: scene.heading, shot: scene.shots[j]! };
  }
  return undefined;
}
