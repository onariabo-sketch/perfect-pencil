import { describe, expect, it } from 'vitest';
import { reviewScope } from '../../core/copilot/review';
import type { Narrative } from '../../core/narrative/types';
import type { Storyboard } from '../../core/storyboard/types';
import { formatReview } from './formatReview';

describe('formatReview', () => {
  it('says scenes and shots', () => {
    expect(formatReview({ scenes: 8, shots: 24 })).toBe('Revisé 8 escenas y 24 planos.');
  });

  it('uses the singular', () => {
    expect(formatReview({ scenes: 1, shots: 1 })).toBe('Revisé 1 escena y 1 plano.');
  });

  it('says only what exists', () => {
    expect(formatReview({ scenes: 5, shots: 0 })).toBe('Revisé 5 escenas.');
    expect(formatReview({ scenes: 0, shots: 3 })).toBe('Revisé 3 planos.');
  });

  it('is empty when there is nothing to review', () => {
    expect(formatReview({ scenes: 0, shots: 0 })).toBe('');
  });
});

describe('reviewScope', () => {
  it('counts the narrative scenes, or the storyboard scenes and shots', () => {
    const narrative = { scenes: [{}, {}, {}] } as unknown as Narrative;
    const storyboard = { scenes: [{ shots: [{}, {}] }, { shots: [{}] }] } as unknown as Storyboard;
    expect(reviewScope(narrative, undefined)).toEqual({ scenes: 3, shots: 0 });
    expect(reviewScope(undefined, storyboard)).toEqual({ scenes: 2, shots: 3 });
    expect(reviewScope(undefined, undefined)).toEqual({ scenes: 0, shots: 0 });
  });
});
