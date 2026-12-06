import { describe, expect, it } from 'vitest';
import {
  buildProfile,
  initialDraft,
  isComplete,
  OPTIONS,
  parseStoredProfile,
  QUESTIONS,
  toStored,
  type Answers,
} from './profile';

const answers: Answers = {
  discipline: 'manga',
  hardware: 'pcWithScreenlessTablet',
  experience: 'someWorks',
  register: 'informal',
  dialect: 'es-CL',
  companion: false,
};

describe('questionnaire', () => {
  it('has six questions, each with options', () => {
    expect(QUESTIONS).toHaveLength(6);
    for (const q of QUESTIONS) expect(OPTIONS[q].length).toBeGreaterThan(0);
  });

  it('starts with the single dialect answered and is complete only when every question is', () => {
    const draft = initialDraft();
    expect(draft.dialect).toBe('es-CL');
    expect(isComplete(draft)).toBe(false);
    expect(isComplete({ ...answers, companion: undefined })).toBe(false);
    expect(isComplete(answers)).toBe(true);
  });
});

describe('buildProfile', () => {
  it('derives the engine and canvas share from the answers', () => {
    expect(buildProfile(answers)).toMatchObject({ engine: 'dramaticCurve', canvasPercent: 75 });
    expect(buildProfile({ ...answers, discipline: 'storyboard', hardware: 'tabletOnly' })).toMatchObject({
      engine: 'cinematic',
      canvasPercent: 94,
    });
  });
});

describe('stored profile', () => {
  it('round-trips through JSON', () => {
    const stored = toStored(answers);
    expect(stored).toEqual({ discipline: 'manga', experience: 'someWorks', dialect: 'es-CL', companion: false });
    expect(parseStoredProfile(JSON.parse(JSON.stringify(stored)))).toEqual(stored);
  });

  it('rejects missing or invalid data', () => {
    expect(parseStoredProfile(null)).toBeNull();
    expect(parseStoredProfile('x')).toBeNull();
    expect(parseStoredProfile({ ...toStored(answers), discipline: 'novel' })).toBeNull();
    expect(parseStoredProfile({ ...toStored(answers), companion: 'yes' })).toBeNull();
    expect(parseStoredProfile({ ...toStored(answers), dialect: 'es-MX' })).toBeNull();
  });
});
