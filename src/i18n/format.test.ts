import { describe, expect, it } from 'vitest';
import { fill, formatSeconds } from './format';

describe('fill', () => {
  it('replaces known placeholders and keeps unknown ones', () => {
    expect(fill('¿Borrar «{name}»? {other}', { name: 'Ronin' })).toBe('¿Borrar «Ronin»? {other}');
  });
});

describe('formatSeconds', () => {
  it('uses a decimal comma under a minute', () => {
    expect(formatSeconds(42.5)).toBe('42,5 s');
    expect(formatSeconds(3)).toBe('3 s');
  });

  it('uses minutes and padded seconds from 60 s', () => {
    expect(formatSeconds(125)).toBe('2 min 05 s');
  });
});
