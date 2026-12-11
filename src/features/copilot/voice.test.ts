import { describe, expect, it } from 'vitest';
import { REGISTERS } from '../../core/copilot/types';
import { t } from '../../i18n';

/** Tantō's voice rules (task 2.1): same content in every register, no flattery, no affect. */
const messages = Object.entries(t.copilot.messages);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const FLATTERY = /genial|excelente|incre[ií]ble|maravillos|perfect[oa]|bien hecho|buen trabajo|felicidades|me encanta|querid[oa]|cari[ñn]o|amig[oa]/i;
const PERSONAL = /c[oó]mo est[aá]s|tu d[ií]a|descansa|tu vida|te sientes|¿est[aá]s bien/i;

describe('Tantō voice', () => {
  it.each(messages)('%s uses the same data in every register', (_id, byRegister) => {
    const reference = placeholders(byRegister.intermediate);
    for (const r of REGISTERS) expect(placeholders(byRegister[r])).toEqual(reference);
  });

  it.each(messages)('%s states a fact and an action in every register (two sentences or more)', (_id, byRegister) => {
    for (const r of REGISTERS) expect(byRegister[r].split(/[.:;]\s/).length).toBeGreaterThanOrEqual(2);
  });

  it('never flatters, feigns affection or asks about personal life', () => {
    const all = [
      ...messages.flatMap(([, byRegister]) => REGISTERS.map((r) => byRegister[r])),
      t.copilot.none,
      t.copilot.waiting,
      t.copilot.silenced,
    ];
    for (const text of all) {
      expect(text).not.toMatch(FLATTERY);
      expect(text).not.toMatch(PERSONAL);
    }
  });

  it('criticizes the work, not the person, in the informal register', () => {
    for (const [, byRegister] of messages) expect(byRegister.informal).not.toMatch(/\bte faltan?\b/i);
  });

  it('explains why the Tantō went silent', () => {
    expect(t.copilot.silenced).toContain('3');
  });
});
