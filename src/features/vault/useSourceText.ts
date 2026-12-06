import { useCallback, useEffect, useRef, useState } from 'react';
import { projectRepo } from '../../storage/projects';

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'error';

const SAVE_DELAY_MS = 500;

/**
 * Source text of a project with debounced autosave. Pending changes are
 * flushed when the project closes or the page is hidden.
 */
export function useSourceText(projectId: string) {
  const [text, setTextState] = useState('');
  const [status, setStatus] = useState<SaveStatus>('loading');
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const value = pending.current;
    if (value === null) return;
    pending.current = null;
    try {
      await projectRepo.saveSourceText(projectId, value);
      if (pending.current === null) setStatus('saved');
    } catch {
      setStatus('error');
    }
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    projectRepo.getSourceText(projectId).then(
      (loaded) => {
        if (cancelled) return;
        setTextState(loaded);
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
  }, [projectId, flush]);

  const setText = (value: string) => {
    setTextState(value);
    pending.current = value;
    setStatus('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  };

  return { text, setText, status };
}
