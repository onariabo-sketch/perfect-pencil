import type { Narrative } from '../../core/narrative/types';
import { projectRepo } from '../../storage/projects';
import { useUndoableAutosave } from '../vault/useUndoableAutosave';

/** Scene cards and tension curve of a project with autosave and undo. */
export function useNarrative(projectId: string) {
  const { value, ...rest } = useUndoableAutosave<Narrative>(
    `narrative:${projectId}`,
    () => projectRepo.getNarrative(projectId),
    (n) => projectRepo.saveNarrative(projectId, n),
    () => projectRepo.deleteNarrative(projectId),
  );
  return { narrative: value, ...rest };
}

export type NarrativeState = ReturnType<typeof useNarrative>;
