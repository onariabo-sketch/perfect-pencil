import { describe, expect, it } from 'vitest';
import { isThemeChoice, nextTheme, resolveTheme } from './theme';

describe('theme', () => {
  it('follows the device when automatic', () => {
    expect(resolveTheme('auto', true)).toBe('night');
    expect(resolveTheme('auto', false)).toBe('day');
  });

  it('keeps a fixed choice whatever the device says', () => {
    expect(resolveTheme('day', true)).toBe('day');
    expect(resolveTheme('night', false)).toBe('night');
  });

  it('cycles automatic, day and night', () => {
    expect(nextTheme('auto')).toBe('day');
    expect(nextTheme('day')).toBe('night');
    expect(nextTheme('night')).toBe('auto');
  });

  it('accepts only known choices', () => {
    expect(isThemeChoice('night')).toBe(true);
    expect(isThemeChoice('dark')).toBe(false);
    expect(isThemeChoice(null)).toBe(false);
  });
});
