import { esCL, type Messages } from './es-CL';

/**
 * Language and regional variant ("jerga"). Adding one means adding its message
 * file here: onboarding, Settings and every project's selector pick it up.
 */
export type Locale = 'es-CL';

const locales: Record<Locale, Messages> = {
  'es-CL': esCL,
};

export const LOCALES = Object.keys(locales) as Locale[];

export const defaultLocale: Locale = 'es-CL';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * Locale a project works in: its own choice when it has one, otherwise the
 * general preference (decision A: default preference plus one per project).
 */
export function resolveLocale(projectLocale: Locale | undefined, preferred: Locale): Locale {
  return projectLocale ?? preferred;
}

export function getMessages(locale: Locale = defaultLocale): Messages {
  return locales[locale];
}

/** Current UI strings. Only one locale exists, so the UI does not switch yet. */
export const t = getMessages();
