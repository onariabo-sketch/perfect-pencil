/**
 * Demo Mode (task 1.6): an isolated workspace with the example projects, for
 * showing the app without touching the user's real projects. It is a second
 * IndexedDB database with the same tables (no schema change); which one opens
 * is decided once at startup, so entering or leaving reloads the page.
 */
const DEMO_KEY = 'pp.demoMode';

/** Database used only by Demo Mode. The real projects live in `DB_NAME` (db.ts). */
export const DEMO_DB_NAME = 'perfect-pencil-demo';

export function isDemoMode(): boolean {
  try {
    // `window` first: outside a browser (tests) there is no storage to read.
    return typeof window !== 'undefined' && window.localStorage.getItem(DEMO_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveDemoMode(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(DEMO_KEY, '1');
    else window.localStorage.removeItem(DEMO_KEY);
  } catch {
    // Without localStorage the app simply stays in normal mode.
  }
}

export class NotDemoDatabaseError extends Error {
  constructor(name: string) {
    super(`Refusing to reset "${name}": only the demo database can be reset`);
  }
}

/** Deletes every demo project. Refuses any database other than the demo one. */
export async function resetDemoDatabase(target: { name: string; delete: () => Promise<void> }): Promise<void> {
  if (target.name !== DEMO_DB_NAME) throw new NotDemoDatabaseError(target.name);
  await target.delete();
}
