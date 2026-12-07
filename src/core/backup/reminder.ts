/** Gentle reminder to export when no backup was made for a while. */
export const REMINDER_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
export const REMINDER_MS = REMINDER_DAYS * DAY_MS;

export interface BackupState {
  /** Epoch ms of the last export, if any. */
  lastExportAt?: number;
  /** Start of the count when nothing was exported yet. */
  firstLaunchAt?: number;
  /** Reminder dismissed: hidden until then. */
  snoozedUntil?: number;
  /** navigator.storage.persist() was already asked once. */
  persistRequested?: boolean;
}

export function shouldRemind(state: BackupState, now: number, hasProjects: boolean): boolean {
  if (!hasProjects) return false;
  if (state.snoozedUntil !== undefined && now < state.snoozedUntil) return false;
  const since = state.lastExportAt ?? state.firstLaunchAt;
  return since !== undefined && now - since > REMINDER_MS;
}

export const markExported = (state: BackupState, now: number): BackupState => ({
  ...state,
  lastExportAt: now,
  snoozedUntil: undefined,
});

export const snooze = (state: BackupState, now: number): BackupState => ({ ...state, snoozedUntil: now + REMINDER_MS });

/** Starts the count for installs that never had it (first launch or older versions). */
export const withFirstLaunch = (state: BackupState, now: number): BackupState =>
  state.firstLaunchAt === undefined ? { ...state, firstLaunchAt: now } : state;

/** Validates stored data; anything unexpected is dropped. */
export function parseBackupState(value: unknown): BackupState {
  if (typeof value !== 'object' || value === null) return {};
  const v = value as Record<string, unknown>;
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
  const state: BackupState = {};
  const lastExportAt = num(v.lastExportAt);
  const firstLaunchAt = num(v.firstLaunchAt);
  const snoozedUntil = num(v.snoozedUntil);
  if (lastExportAt !== undefined) state.lastExportAt = lastExportAt;
  if (firstLaunchAt !== undefined) state.firstLaunchAt = firstLaunchAt;
  if (snoozedUntil !== undefined) state.snoozedUntil = snoozedUntil;
  if (v.persistRequested === true) state.persistRequested = true;
  return state;
}
