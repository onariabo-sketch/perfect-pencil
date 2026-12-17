import { parseFavorites, type Favorite } from '../core/studio/favorites';
import { DEFAULT_PILL, parsePill, type PillPlacement } from '../core/studio/pill';
import { parseBackupState, type BackupState } from '../core/backup/reminder';
import { DEFAULT_REGISTER, REGISTERS, type Register } from '../core/copilot/types';
import { parseStoredProfile, type StoredProfile } from '../core/onboarding/profile';
import { DEFAULT_LAYOUT_MODE, isLayoutMode, type LayoutMode } from '../core/layout';
import { DEFAULT_THEME, isThemeChoice, type ThemeChoice } from '../core/ui/theme';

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

const PICKER_VIEW_KEY = 'pp.colorPickerView';
export const PICKER_VIEWS = ['swatches', 'wheel', 'spectrum'] as const;
export type PickerView = (typeof PICKER_VIEWS)[number];

/** Last view the colour picker showed (numbered swatches, wheel or open spectrum). */
export function loadPickerView(): PickerView {
  try {
    const stored = localStorage.getItem(PICKER_VIEW_KEY);
    return (PICKER_VIEWS as readonly string[]).includes(stored ?? '') ? (stored as PickerView) : 'swatches';
  } catch {
    return 'swatches';
  }
}

export function savePickerView(view: PickerView): void {
  try {
    localStorage.setItem(PICKER_VIEW_KEY, view);
  } catch {
    // Preference simply won't persist.
  }
}

const RECENT_COLORS_KEY = 'pp.recentColors';

/** Colours used last in the colour picker, newest first. */
export function loadRecentColors(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_COLORS_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((c): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c)).slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentColors(colors: readonly string[]): void {
  try {
    localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(colors));
  } catch {
    // Preference simply won't persist.
  }
}

const FAVORITE_FIGURES_KEY = 'pp.favoriteFigures';

/** Favourite mannequins (up to 10, each with its colour), the most used first. */
export function loadFavoriteFigures(): Favorite[] {
  try {
    return parseFavorites(JSON.parse(localStorage.getItem(FAVORITE_FIGURES_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function saveFavoriteFigures(list: readonly Favorite[]): void {
  try {
    localStorage.setItem(FAVORITE_FIGURES_KEY, JSON.stringify(list));
  } catch {
    // Preference simply won't persist.
  }
}

const THEME_KEY = 'pp.theme';

/** Day, night or automatic (follows the device). */
export function loadTheme(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return isThemeChoice(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(choice: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Preference simply won't persist.
  }
}
