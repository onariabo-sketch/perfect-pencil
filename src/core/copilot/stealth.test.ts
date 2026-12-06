import { describe, expect, it } from 'vitest';
import { REGISTERS, type MessageId, type Observation } from './types';
import { dismiss, engage, initialCopilotState, pruneDismissed, summon, visibleObservations } from './stealth';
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
