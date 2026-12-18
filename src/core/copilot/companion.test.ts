import { describe, expect, it } from 'vitest';
import {
  FLOW_QUIET_MS,
  TEASE_COOLDOWN_MS,
  UNDO_STREAK,
  UNDO_WINDOW_MS,
  canTease,
  moodFor,
  pickVariant,
  pruneUndos,
  solvedOne,
  teaseForObservations,
  teaseForUndos,
  undoStreak,
  type TeaseGate,
} from './companion';
import type { Observation } from './types';

const NOW = 1_000_000_000;
const gate = (over: Partial<TeaseGate> = {}): TeaseGate => ({
  companion: true,
  register: 'informal',
  silenced: false,
  lastTeaseAt: null,
  lastStrokeAt: null,
  now: NOW,
  ...over,
});

const obs = (id: string, message: Observation['message'] = 'flatTension'): Observation => ({
  id,
  rule: 'flatTension',
  message,
  targetIds: ['s1'],
  params: { from: 3, to: 5 },
});

describe('moodFor', () => {
  const base = { silenced: false, visibleCount: 0, teasing: false, pleasedUntil: 0, now: NOW };
  it('is calm with nothing to say and attentive with observations', () => {
    expect(moodFor(base)).toBe('calm');
    expect(moodFor({ ...base, visibleCount: 2 })).toBe('attentive');
  });
  it('is pleased for a moment after a fix', () => {
    expect(moodFor({ ...base, visibleCount: 1, pleasedUntil: NOW + 1 })).toBe('pleased');
  });
  it('Stealth Mode wins over everything', () => {
    expect(moodFor({ ...base, silenced: true, teasing: true, pleasedUntil: NOW + 1 })).toBe('quiet');
  });
  it('thinks while reviewing, below a fix, a joke and Stealth Mode', () => {
    expect(moodFor({ ...base, visibleCount: 2, thinking: true })).toBe('thinking');
    expect(moodFor({ ...base, thinking: true, pleasedUntil: NOW + 1 })).toBe('pleased');
    expect(moodFor({ ...base, thinking: true, silenced: true })).toBe('quiet');
  });
  it('shows the teasing face while a joke is on screen', () => {
    expect(moodFor({ ...base, teasing: true, visibleCount: 1 })).toBe('teasing');
  });
});

describe('solvedOne', () => {
  it('only when the count drops', () => {
    expect(solvedOne(2, 1)).toBe(true);
    expect(solvedOne(1, 1)).toBe(false);
    expect(solvedOne(0, 1)).toBe(false);
  });
});

describe('canTease', () => {
  it('needs Tamagotchi mode and the informal register', () => {
    expect(canTease(gate())).toBe(true);
    expect(canTease(gate({ companion: false }))).toBe(false);
    expect(canTease(gate({ register: 'intermediate' }))).toBe(false);
    expect(canTease(gate({ register: 'formal' }))).toBe(false);
  });
  it('yields to Stealth Mode', () => {
    expect(canTease(gate({ silenced: true }))).toBe(false);
  });
  it('waits while the author is drawing', () => {
    expect(canTease(gate({ lastStrokeAt: NOW - 1_000 }))).toBe(false);
    expect(canTease(gate({ lastStrokeAt: NOW - FLOW_QUIET_MS }))).toBe(true);
  });
  it('keeps a long gap between jokes', () => {
    expect(canTease(gate({ lastTeaseAt: NOW - TEASE_COOLDOWN_MS + 1 }))).toBe(false);
    expect(canTease(gate({ lastTeaseAt: NOW - TEASE_COOLDOWN_MS }))).toBe(true);
  });
});

describe('undo streaks', () => {
  it('counts only undos inside the window', () => {
    const times = [NOW - UNDO_WINDOW_MS - 1, NOW - 10, NOW - 5, NOW];
    expect(undoStreak(times, NOW)).toBe(3);
    expect(pruneUndos(times, NOW)).toEqual([NOW - 10, NOW - 5, NOW]);
  });
  it('jokes only from the threshold up', () => {
    const variants = () => 2;
    expect(teaseForUndos(UNDO_STREAK - 1, NOW, variants)).toBeNull();
    const tease = teaseForUndos(UNDO_STREAK, NOW, variants);
    expect(tease?.id).toBe('undoStreak');
    expect(tease?.params.n).toBe(UNDO_STREAK);
  });
});

describe('teaseForObservations', () => {
  it('jokes about the first observation not joked about yet', () => {
    const tease = teaseForObservations([obs('a'), obs('b', 'dialogueOverflow')], new Set(['a']), () => 2);
    expect(tease?.id).toBe('dialogueOverflow');
    expect(tease?.key).toBe('b');
  });
  it('returns nothing when every observation already had its joke', () => {
    expect(teaseForObservations([obs('a')], new Set(['a']), () => 2)).toBeNull();
  });
});

describe('pickVariant', () => {
  it('is stable and inside the range', () => {
    expect(pickVariant('x', 3)).toBe(pickVariant('x', 3));
    expect(pickVariant('anything', 3)).toBeLessThan(3);
    expect(pickVariant('anything', 1)).toBe(0);
  });
});
