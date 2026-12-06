import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'error';

const SAVE_DELAY_MS = 500;

/**
 * A value loaded from storage and saved automatically after changes stop
 * for a moment. Pending changes are flushed when `key` changes, on unmount
 * and when the page is hidden.
 */
export function useAutosave<T>(key: string, initial: T, load: () => Promise<T>, save: (value: T) => Promise<void>) {
  const [value, setValueState] = useState<T>(initial);
  const [status, setStatus] = useState<SaveStatus>('loading');
  const pending = useRef<{ value: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const loadRef = useRef(load);
  const saveRef = useRef(save);
  loadRef.current = load;
  saveRef.current = save;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const item = pending.current;
    if (!item) return;
    pending.current = null;
    try {
      await saveRef.current(item.value);
      if (!pending.current) setStatus('saved');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    loadRef.current().then(
      (loaded) => {
        if (cancelled) return;
        setValueState(loaded);
        setStatus('saved');
      },
      () => !cancelled && setStatus('error'),
    );
    const onHide = () => void flush();
    window.addEventListener('pagehide', onHide);
    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', onHide);
      void flush();
    };
  }, [key, flush]);

  const setValue = useCallback(
    (next: T) => {
      setValueState(next);
      pending.current = { value: next };
      setStatus('saving');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush],
  );

  return { value, setValue, status };
}
