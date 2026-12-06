import { describe, expect, it } from 'vitest';
import { fill } from './format';

describe('fill', () => {
  it('replaces known placeholders and keeps unknown ones', () => {
    expect(fill('¿Borrar «{name}»? {other}', { name: 'Ronin' })).toBe('¿Borrar «Ronin»? {other}');
  });
});
