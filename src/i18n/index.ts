import { esCL, type Messages } from './es-CL';

export type Locale = 'es-CL';

const locales: Record<Locale, Messages> = {
  'es-CL': esCL,
};

export const defaultLocale: Locale = 'es-CL';

export function getMessages(locale: Locale = defaultLocale): Messages {
  return locales[locale];
}

/** Current UI strings. Locale switching arrives with onboarding/settings. */
export const t = getMessages();
