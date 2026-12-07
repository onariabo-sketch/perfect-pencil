import { useState } from 'react';
import { addStroke, commit, redo as redoStep, undo as undoStep, type History } from '../../core/studio/history';
import { emptyDrawing, type Drawing, type Stroke } from '../../core/studio/types';
import { projectRepo } from '../../storage/projects';
import { useAutosave } from '../vault/useAutosave';

type Steps = Pick<History, 'past' | 'future'>;

/** The project's page drawing, autosaved, with undo/redo for the session. */
export function useDrawing(projectId: string) {
  const { value, setValue, status } = useAutosave<Drawing>(
    `drawing:${projectId}`,
    emptyDrawing(),
    async () => (await projectRepo.getDrawing(projectId)) ?? emptyDrawing(),
    (d) => projectRepo.saveDrawing(projectId, d),
  );
  const [steps, setSteps] = useState<Steps>({ past: [], future: [] });

  const run = (step: (h: History) => History) => {
    const next = step({ ...steps, present: value });
    if (next.present === value) return;
    setSteps({ past: next.past, future: next.future });
    setValue(next.present);
  };

  return {
    drawing: value,
    status,
    addStroke: (stroke: Stroke) => run((h) => commit(h, addStroke(h.present, stroke))),
    clear: () => run((h) => (h.present.strokes.length ? commit(h, { ...h.present, strokes: [] }) : h)),
    undo: () => run(undoStep),
    redo: () => run(redoStep),
    canUndo: steps.past.length > 0,
    canRedo: steps.future.length > 0,
  };
}

export type DrawingState = ReturnType<typeof useDrawing>;
