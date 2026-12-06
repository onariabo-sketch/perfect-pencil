import { useRef, useState } from 'react';
import type { Storyboard } from '../../core/storyboard/types';
import { projectRepo } from '../../storage/projects';
import { useAutosave } from '../vault/useAutosave';

const MAX_HISTORY = 50;
const COALESCE_MS = 1000;

export interface ApplyOptions {
  /** Consecutive changes with the same key within 1 s share one undo step (e.g. typing). */
  coalesce?: string;
}

/** Storyboard of a project with autosave and an in-memory undo history. */
export function useStoryboard(projectId: string) {
  const { value, setValue, status } = useAutosave<Storyboard | undefined>(
    `storyboard:${projectId}`,
    undefined,
    () => projectRepo.getStoryboard(projectId),
    (sb) => (sb ? projectRepo.saveStoryboard(projectId, sb) : projectRepo.deleteStoryboard(projectId)),
  );
  const [history, setHistory] = useState<(Storyboard | undefined)[]>([]);
  const last = useRef<{ key: string; at: number } | null>(null);

  const apply = (next: Storyboard | undefined, options: ApplyOptions = {}) => {
    const now = Date.now();
    const coalesced =
      options.coalesce !== undefined &&
      last.current?.key === options.coalesce &&
      now - last.current.at < COALESCE_MS;
    if (!coalesced) setHistory((h) => [...h.slice(-(MAX_HISTORY - 1)), value]);
    last.current = options.coalesce ? { key: options.coalesce, at: now } : null;
    setValue(next);
  };

  const undo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    last.current = null;
    setValue(previous);
  };

  return { storyboard: value, status, apply, undo, canUndo: history.length > 0 };
}

export type StoryboardState = ReturnType<typeof useStoryboard>;
