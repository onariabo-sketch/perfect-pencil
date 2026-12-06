import { DEFAULT_LAYOUT_MODE, isLayoutMode, type LayoutMode } from '../core/layout';

/**
 * Small UI preferences kept in localStorage. Project data goes to IndexedDB
 * (Task 2). Storage may be unavailable (private mode), so every access is guarded.
 */
const LAYOUT_MODE_KEY = 'pp.layoutMode';

export function loadLayoutMode(): LayoutMode {
  try {
    const stored = localStorage.getItem(LAYOUT_MODE_KEY);
    return isLayoutMode(stored) ? stored : DEFAULT_LAYOUT_MODE;
  } catch {
    return DEFAULT_LAYOUT_MODE;
  }
}

export function saveLayoutMode(mode: LayoutMode): void {
  try {
    localStorage.setItem(LAYOUT_MODE_KEY, mode);
  } catch {
    // Preference simply won't persist.
  }
}
