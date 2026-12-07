import { DEFAULT_PILL, parsePill, type PillPlacement } from '../core/studio/pill';
import { parseBackupState, type BackupState } from '../core/backup/reminder';
import { DEFAULT_REGISTER, REGISTERS, type Register } from '../core/copilot/types';
import { parseStoredProfile, type StoredProfile } from '../core/onboarding/profile';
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

const REGISTER_KEY = 'pp.copilotRegister';

export function loadRegister(): Register {
  try {
    const stored = localStorage.getItem(REGISTER_KEY);
    return (REGISTERS as readonly string[]).includes(stored ?? '') ? (stored as Register) : DEFAULT_REGISTER;
  } catch {
    return DEFAULT_REGISTER;
  }
}

export function saveRegister(register: Register): void {
  try {
    localStorage.setItem(REGISTER_KEY, register);
  } catch {
    // Preference simply won't persist.
  }
}

const PROFILE_KEY = 'pp.profile';

/** Onboarding profile; null until the questionnaire has been accepted. */
export function loadProfile(): StoredProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? parseStoredProfile(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveProfile(profile: StoredProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Preference simply won't persist; onboarding will show again next time.
  }
}

const BACKUP_KEY = 'pp.backup';

export function loadBackupState(): BackupState {
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    return raw ? parseBackupState(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function saveBackupState(state: BackupState): void {
  try {
    localStorage.setItem(BACKUP_KEY, JSON.stringify(state));
  } catch {
    // The reminder simply starts over next time.
  }
}

const PILL_KEY = 'pp.studioPill';

export function loadPill(): PillPlacement {
  try {
    return parsePill(localStorage.getItem(PILL_KEY));
  } catch {
    return DEFAULT_PILL;
  }
}

export function savePill(pill: PillPlacement): void {
  try {
    localStorage.setItem(PILL_KEY, JSON.stringify(pill));
  } catch {
    // Preference simply won't persist.
  }
}
