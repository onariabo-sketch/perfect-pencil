import { describe, expect, it } from 'vitest';
import { engineFor } from './engine';
import { DISCIPLINES } from './project';

describe('engineFor', () => {
  it('sends storyboard to the cinematic engine', () => {
    expect(engineFor('storyboard')).toBe('cinematic');
  });

  it('sends serialized disciplines to the dramatic curve engine', () => {
    for (const d of DISCIPLINES.filter((d) => d !== 'storyboard')) {
      expect(engineFor(d)).toBe('dramaticCurve');
    }
  });
});
