import type { Storyboard } from '../../core/storyboard/types';
import { projectRepo } from '../../storage/projects';
import { useUndoableAutosave } from '../vault/useUndoableAutosave';

export type { ApplyOptions } from '../vault/useUndoableAutosave';

/** Storyboard of a project with autosave and undo. */
export function useStoryboard(projectId: string) {
  const { value, ...rest } = useUndoableAutosave<Storyboard>(
    `storyboard:${projectId}`,
    () => projectRepo.getStoryboard(projectId),
    (sb) => projectRepo.saveStoryboard(projectId, sb),
    () => projectRepo.deleteStoryboard(projectId),
  );
  return { storyboard: value, ...rest };
}

export type StoryboardState = ReturnType<typeof useStoryboard>;
