import { describe, expect, it } from 'vitest';
import { REGISTERS, type MessageId, type Observation } from './types';
import {
  dismiss,
  engage,
  initialCopilotState,
  mute,
  orderObservations,
  pruneDismissed,
  ruleScore,
  summon,
  unmute,
  visibleObservations,
} from './stealth';
import { esCL } from '../../i18n/es-CL';

const obs = (id: string): Observation => ({ id, rule: 'flatTension', message: 'flatTension', targetIds: [], params: {} });

describe('Stealth Mode', () => {
  it('goes silent after 3 consecutive dismissals', () => {
    let s = initialCopilotState;
    s = dismiss(s, 'a');
    s = dismiss(s, 'b');
    expect(s.silenced).toBe(false);
    s = dismiss(s, 'c');
    expect(s.silenced).toBe(true);
    expect(visibleObservations([obs('d')], s)).toEqual([]);
  });

  it('resets the streak when the author engages', () => {
    let s = dismiss(dismiss(initialCopilotState, 'a'), 'b');
    s = engage(s);
    s = dismiss(s, 'c');
    expect(s.silenced).toBe(false);
    expect(s.consecutiveDismissals).toBe(1);
  });

  it('comes back only when summoned, keeping dismissed observations hidden', () => {
    const silent = dismiss(dismiss(dismiss(initialCopilotState, 'a'), 'b'), 'c');
    const back = summon(silent);
    expect(back.silenced).toBe(false);
    expect(visibleObservations([obs('a'), obs('d')], back).map((o) => o.id)).toEqual(['d']);
  });

  it('forgets dismissals of situations that no longer exist', () => {
    const s = dismiss(dismiss(initialCopilotState, 'a'), 'b');
    expect(pruneDismissed(s, [obs('b')]).dismissed).toEqual(['b']);
  });
});

describe('Tantō messages', () => {
  it('exist in all three registers for every message', () => {
    const ids: MessageId[] = ['flatTension', 'missingBeats', 'dialogueOverflow', 'characterGap', 'characterGone'];
    for (const id of ids) {
      for (const register of REGISTERS) {
        expect(esCL.copilot.messages[id][register].length).toBeGreaterThan(20);
      }
    }
  });

  it('never flatter', () => {
    const all = JSON.stringify(esCL.copilot).toLowerCase();
    for (const word of ['excelente', 'genial', 'increíble', 'perfecto', 'bravo', 'felicitaciones', 'muy bien']) {
      expect(all).not.toContain(word);
    }
  });
});

describe('Muting one kind of observation', () => {
  const of = (id: string, rule: Observation['rule']): Observation => ({ id, rule, message: rule, targetIds: [], params: {} });

  it('hides only that kind, in this project, without counting as a dismissal', () => {
    const s = mute(initialCopilotState, 'flatTension');
    expect(s.consecutiveDismissals).toBe(0);
    expect(visibleObservations([of('a', 'flatTension'), of('b', 'missingBeats')], s).map((o) => o.id)).toEqual(['b']);
  });

  it('can be undone', () => {
    const s = unmute(mute(initialCopilotState, 'flatTension'), 'flatTension');
    expect(visibleObservations([of('a', 'flatTension')], s)).toHaveLength(1);
  });

  it('reads older saved states that have no muted list', () => {
    expect(visibleObservations([of('a', 'characterGap')], { dismissed: [], consecutiveDismissals: 0, silenced: false })).toHaveLength(1);
  });
});

describe('Order of observations', () => {
  const of = (id: string, rule: Observation['rule']): Observation => ({ id, rule, message: rule, targetIds: [], params: {} });
  const all = [of('gap', 'characterGap'), of('flat', 'flatTension'), of('talk', 'dialogueOverflow'), of('beats', 'missingBeats')];

  it('puts the most important first', () => {
    expect(orderObservations(all, initialCopilotState).map((o) => o.id)).toEqual(['beats', 'flat', 'talk', 'gap']);
  });

  it('lets what the author acts on rise, and what they keep dismissing sink, one place at most', () => {
    let s = initialCopilotState;
    for (let i = 0; i < 4; i++) s = engage(s, 'dialogueOverflow');
    for (let i = 0; i < 4; i++) s = { ...dismiss(s, `x${i}`, 'flatTension'), silenced: false };
    expect(orderObservations(all, s).map((o) => o.id)).toEqual(['beats', 'talk', 'flat', 'gap']);
    let t = initialCopilotState;
    for (let i = 0; i < 20; i++) t = engage(t, 'characterGap');
    expect(ruleScore('characterGap', t.usage)).toBe(2.5);
    expect(orderObservations(all, t).map((o) => o.id)).toEqual(['beats', 'flat', 'gap', 'talk']);
  });

  it('counts a jump as use and a dismissal per kind', () => {
    const s = dismiss(engage(initialCopilotState, 'missingBeats'), 'a', 'missingBeats');
    expect(s.usage?.missingBeats).toEqual({ used: 1, dismissed: 1 });
  });
});
