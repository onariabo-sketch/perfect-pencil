import { projectRepo } from '../../storage/projects';
import { useAutosave } from './useAutosave';

export type { SaveStatus } from './useAutosave';

/** Source text of a project with debounced autosave. */
export function useSourceText(projectId: string) {
  const { value, setValue, status } = useAutosave(
    `source:${projectId}`,
    '',
    () => projectRepo.getSourceText(projectId),
    (text) => projectRepo.saveSourceText(projectId, text),
  );
  return { text: value, setText: setValue, status };
}

export type SourceTextState = ReturnType<typeof useSourceText>;
