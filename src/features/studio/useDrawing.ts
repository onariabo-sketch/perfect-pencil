import { useRef, useState } from 'react';
import { newId } from '../../core/id';
import type { Layer0 } from '../../core/studio/panels';
import { addStroke, addStrokes, clearDrawing, commit, redo as redoStep, undo as undoStep, type History } from '../../core/studio/history';
import {
  addLayer,
  moveLayer,
  setLayerAdjust,
  setLayerBlend,
  setLayerClipped,
  nextLayerName,
  removeLayer,
  renameLayer,
  setActiveLayer,
  setLayerLocked,
  setLayerOpacity,
  setLayerVisible,
} from '../../core/studio/layers';
import { sheetKey, type SheetTarget } from '../../core/studio/sheets';
import { setTemplate, templateSize, type PageTemplateId } from '../../core/studio/templates';
import { emptyDrawing, type BlendMode, type Drawing, type LayerAdjust, type Stroke } from '../../core/studio/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { projectRepo } from '../../storage/projects';
import { useAutosave } from '../vault/useAutosave';
import { reportActivity } from './activity';

type Steps = Pick<History, 'past' | 'future'>;

const layerName = (n: number) => fill(t.studio.layers.defaultName, { n: String(n) });

/**
 * The project's general page, or the sheet of one scene or shot when `target`
 * is given; autosaved, with undo/redo for the session. A sheet is only stored
 * once something is drawn on it. A page never saved starts blank with the
 * `template` size; a saved page keeps its own size (old pages stay A4).
 */
export function useDrawing(projectId: string, target: SheetTarget | undefined, template: PageTemplateId) {
  const blank = () => emptyDrawing(layerName(1), templateSize(template));
  const { value, setValue, status } = useAutosave<Drawing>(
    target ? `sheet:${projectId}:${sheetKey(target)}` : `drawing:${projectId}`,
    blank(),
    async () =>
      (target ? (await projectRepo.getSheet(projectId, target))?.drawing : await projectRepo.getDrawing(projectId)) ??
      blank(),
    (d) => (target ? projectRepo.saveSheet(projectId, target, d) : projectRepo.saveDrawing(projectId, d)),
  );
  const [steps, setSteps] = useState<Steps>({ past: [], future: [] });
  /** Repeated edits with the same key (a slider being dragged) make one undo step. */
  const lastKey = useRef<string | null>(null);

  const run = (step: (h: History) => History, key: string | null = null) => {
    const next = step({ ...steps, present: value });
    if (next.present === value) return;
    lastKey.current = key;
    setSteps({ past: next.past, future: next.future });
    setValue(next.present);
  };

  /** One undoable edit; with a key, repeats of the same gesture replace the last step. */
  const edit = (change: (d: Drawing) => Drawing, key: string | null = null) => {
    if (key !== null && key === lastKey.current && steps.past.length > 0) {
      // Same gesture as the last step: replace it instead of stacking another.
      const next = change(value);
      if (next !== value) setValue(next);
      return;
    }
    run((h) => {
      const next = change(h.present);
      return next === h.present ? h : commit(h, next);
    }, key);
  };

  /** Undo and redo keep the layer you are on when it still exists (choosing a layer is not a step). */
  const travel = (step: (h: History) => History) =>
    run((h) => {
      const next = step(h);
      if (next === h) return h;
      return { ...next, present: setActiveLayer(next.present, h.present.activeLayerId) };
    });

  return {
    drawing: value,
    status,
    addStroke: (stroke: Stroke) => edit((d) => addStroke(d, stroke)),
    /** A stroke with its mirror image (symmetry): one undo step. */
    addStrokes: (strokes: Stroke[]) => {
      reportActivity('stroke');
      edit((d) => (strokes.length === 1 ? addStroke(d, strokes[0]!) : addStrokes(d, strokes)));
    },
    /** Any other undoable change (move, warp, delete a selection…). */
    apply: (change: (d: Drawing) => Drawing, key: string | null = null) => edit(change, key),
    /** Empties the active layer. */
    clear: () => edit(clearDrawing),
    setLayer0: (layer0: Layer0, key: string | null = null) => edit((d) => ({ ...d, layer0 }), key),
    /** Changes a blank page's format (no-op once it has strokes or Capa Cero). */
    setTemplate: (id: PageTemplateId) => edit((d) => setTemplate(d, id)),
    addLayer: () => edit((d) => addLayer(d, newId(), nextLayerName(d, layerName))),
    removeLayer: (id: string) => edit((d) => removeLayer(d, id)),
    renameLayer: (id: string, name: string) => edit((d) => renameLayer(d, id, name)),
    moveLayer: (id: string, to: number) => edit((d) => moveLayer(d, id, to)),
    setVisible: (id: string, visible: boolean) => edit((d) => setLayerVisible(d, id, visible)),
    setLocked: (id: string, locked: boolean) => edit((d) => setLayerLocked(d, id, locked)),
    setOpacity: (id: string, opacity: number, key: string | null = null) =>
      edit((d) => setLayerOpacity(d, id, opacity), key),
    setBlend: (id: string, blend: BlendMode) => edit((d) => setLayerBlend(d, id, blend)),
    setAdjust: (id: string, adjust: LayerAdjust, key: string | null = null) =>
      edit((d) => setLayerAdjust(d, id, adjust), key),
    setClipped: (id: string, clipped: boolean) => edit((d) => setLayerClipped(d, id, clipped)),
    /** Picks the layer to draw on. Saved with the page, but not an undo step. */
    selectLayer: (id: string) => {
      lastKey.current = null;
      const next = setActiveLayer(value, id);
      if (next !== value) setValue(next);
    },
    undo: () => {
      if (steps.past.length > 0) reportActivity('undo');
      travel(undoStep);
    },
    redo: () => travel(redoStep),
    canUndo: steps.past.length > 0,
    canRedo: steps.future.length > 0,
  };
}

export type DrawingState = ReturnType<typeof useDrawing>;
