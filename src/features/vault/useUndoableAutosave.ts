import { useRef, useState } from 'react';
import { useAutosave } from './useAutosave';

const MAX_HISTORY = 50;
const COALESCE_MS = 1000;

export interface ApplyOptions {
  /** Consecutive changes with the same key within 1 s share one undo step (e.g. typing). */
  coalesce?: string;
}

/** Autosaved value with an in-memory undo history (lost on reload). */
export function useUndoableAutosave<T>(
  key: string,
  load: () => Promise<T | undefined>,
  save: (value: T) => Promise<void>,
  clear: () => Promise<void>,
) {
  const { value, setValue, status } = useAutosave<T | undefined>(key, undefined, load, (v) =>
    v === undefined ? clear() : save(v),
  );
  const [history, setHistory] = useState<(T | undefined)[]>([]);
  const last = useRef<{ key: string; at: number } | null>(null);

  const apply = (next: T | undefined, options: ApplyOptions = {}) => {
    const now = Date.now();
    const coalesced =
      options.coalesce !== undefined && last.current?.key === options.coalesce && now - last.current.at < COALESCE_MS;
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

  return { value, status, apply, undo, canUndo: history.length > 0 };
}
