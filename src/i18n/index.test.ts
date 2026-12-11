import { describe, expect, it } from 'vitest';
import { defaultLocale, getMessages, isLocale, LOCALES, resolveLocale } from './index';

describe('locales', () => {
  it('lists Chilean Spanish as the default and has messages for every locale', () => {
    expect(LOCALES).toContain(defaultLocale);
    expect(defaultLocale).toBe('es-CL');
    for (const locale of LOCALES) expect(getMessages(locale).app.name).toBe('Perfect Pencil');
  });

  it('recognises only known locales', () => {
    expect(isLocale('es-CL')).toBe(true);
    expect(isLocale('es-MX')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(42)).toBe(false);
  });

  it("uses the project's own locale, or the general preference when it has none", () => {
    expect(resolveLocale(undefined, 'es-CL')).toBe('es-CL');
    expect(resolveLocale('es-CL', 'es-CL')).toBe('es-CL');
  });
});
