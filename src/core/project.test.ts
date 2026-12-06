import { describe, expect, it } from 'vitest';
import { MAX_PROJECT_NAME_LENGTH, isDiscipline, normalizeProjectName } from './project';

describe('normalizeProjectName', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeProjectName('  Mi   obra  ')).toBe('Mi obra');
  });

  it('rejects empty names', () => {
    expect(normalizeProjectName('   ')).toBeNull();
  });

  it('caps the length', () => {
    expect(normalizeProjectName('a'.repeat(200))).toHaveLength(MAX_PROJECT_NAME_LENGTH);
  });
});

describe('isDiscipline', () => {
  it('accepts known disciplines only', () => {
    expect(isDiscipline('storyboard')).toBe(true);
    expect(isDiscipline('novel')).toBe(false);
  });
});
