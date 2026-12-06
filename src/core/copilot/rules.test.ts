import { describe, expect, it } from 'vitest';
import type { Narrative, NarrativeScene } from '../narrative/types';
import { generateStoryboard } from '../storyboard/generate';
import { parseScreenplay } from '../screenplay/parser';
import { updateShot } from '../storyboard/edit';
import { castFromNarrative, type CastScene } from './characters';
import { characterGaps, dialogueOverflow, flatTension, missingBeats } from './rules';
import { analyzeWithRules } from './rulesCopilot';

const scene = (id: string, tension: number, extra: Partial<NarrativeScene> = {}): NarrativeScene => ({
  id,
  title: id,
  summary: '',
  tension,
  ...extra,
});
const narrative = (tensions: number[], extra: Partial<Narrative> = {}): Narrative => ({
  templateId: 'threeAct',
  scenes: tensions.map((t, i) => scene(`s${i + 1}`, t)),
  ...extra,
});
const cast = (...speakers: string[][]): CastScene[] => speakers.map((s, i) => ({ id: `c${i + 1}`, speakers: new Set(s) }));

describe('flatTension', () => {
  it('flags 3+ consecutive scenes within 1 point', () => {
    const obs = flatTension(narrative([2, 5, 6, 5, 9]));
    expect(obs).toHaveLength(1);
    expect(obs[0]?.params).toEqual({ from: 2, to: 4, min: 5, max: 6 });
    expect(obs[0]?.targetIds).toEqual(['s2', 's3', 's4']);
  });

  it('ignores short or moving stretches', () => {
    expect(flatTension(narrative([5, 5, 8, 8]))).toEqual([]);
    expect(flatTension(narrative([1, 3, 5, 7, 9]))).toEqual([]);
  });

  it('reports separate flat stretches', () => {
    expect(flatTension(narrative([5, 5, 5, 9, 2, 2, 3])).map((o) => o.params.from)).toEqual([1, 5]);
  });

  it('changes fingerprint when the tensions change', () => {
    const a = flatTension(narrative([5, 5, 5]))[0]?.id;
    const b = flatTension(narrative([5, 5, 6]))[0]?.id;
    expect(a).not.toEqual(b);
  });
});

describe('missingBeats', () => {
  it('groups all unassigned beats and points to where the first one should go', () => {
    const n = narrative([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    n.scenes[8] = { ...n.scenes[8]!, beatId: 'climax' };
    const [obs] = missingBeats(n);
    expect(obs?.params).toEqual({
      template: 'threeAct',
      beats: 'incitingIncident,plotPoint1,midpoint,allIsLost',
      count: 4,
    });
    expect(obs?.targetIds).toEqual(['s2']); // 12 % of 10 scenes ≈ scene 2
  });

  it('is silent when every beat is placed or there are no scenes', () => {
    const beats = ['ki', 'sho', 'ten', 'ketsu'];
    const n: Narrative = {
      templateId: 'kishotenketsu',
      scenes: beats.map((b, i) => scene(`s${i}`, i, { beatId: b })),
    };
    expect(missingBeats(n)).toEqual([]);
    expect(missingBeats({ templateId: 'threeAct', scenes: [] })).toEqual([]);
  });
});

describe('dialogueOverflow', () => {
  const sb = generateStoryboard(parseScreenplay('INT. CASA - DÍA\n\nANA\nUno dos tres cuatro cinco seis siete ocho nueve diez.'));
  const shot = sb.scenes[0]!.shots[0]!;

  it('accepts generated durations', () => {
    expect(dialogueOverflow(sb)).toEqual([]);
  });

  it('flags a shot shortened below what its speech needs', () => {
    const short = updateShot(sb, shot.id, { duration: 2 });
    const [obs] = dialogueOverflow(short);
    expect(obs?.params).toEqual({ shot: '1.1', duration: 2, needed: 4 });
    expect(obs?.targetIds[0]).toBe(shot.id);
  });

  it('tolerates a 10 % margin', () => {
    expect(dialogueOverflow(updateShot(sb, shot.id, { duration: 3.75 }))).toEqual([]);
  });
});

describe('characterGaps', () => {
  it('flags a secondary character absent for 4+ scenes between appearances', () => {
    const obs = characterGaps(cast(['ANA', 'LEO'], ['ANA'], ['ANA'], ['ANA'], ['ANA'], ['ANA', 'LEO']));
    expect(obs).toHaveLength(1);
    expect(obs[0]).toMatchObject({ message: 'characterGap', params: { name: 'LEO', from: 2, to: 5 } });
  });

  it('flags a secondary character that never returns for the last 4+ scenes', () => {
    const obs = characterGaps(cast(['ANA', 'LEO'], ['LEO'], ['ANA'], ['ANA'], ['ANA'], ['ANA'], ['ANA']));
    expect(obs).toEqual([
      expect.objectContaining({ message: 'characterGone', params: { name: 'LEO', last: 2, count: 5 } }),
    ]);
  });

  it('ignores the protagonist and one-scene characters', () => {
    // LEO (protagonist) is away for 4 scenes; ANA never leaves for 4+.
    expect(
      characterGaps(
        cast(['LEO'], ['LEO'], ['LEO'], ['ANA'], ['ANA'], ['ANA'], ['ANA'], ['LEO'], ['LEO'], ['LEO']),
      ),
    ).toEqual([]);
    expect(characterGaps(cast(['ANA', 'GUARDIA'], ['ANA'], ['ANA'], ['ANA'], ['ANA'], ['ANA']))).toEqual([]);
  });

  it('reads speakers from narrative summaries', () => {
    const n = narrative([5], {});
    n.scenes[0] = scene('s1', 5, { summary: 'Mara baja.\nMARA: ¿Hay alguien?\nGUARDIA (O.S.): Cerrado.\nNota: revisar' });
    expect([...castFromNarrative(n)[0]!.speakers]).toEqual(['MARA', 'GUARDIA']);
  });
});

describe('analyzeWithRules', () => {
  it('runs storyboard rules for storyboard projects and curve rules otherwise', () => {
    const n = narrative([5, 5, 5]);
    expect(analyzeWithRules({ discipline: 'storyboard', narrative: n })).toEqual([]);
    expect(analyzeWithRules({ discipline: 'manga', narrative: n }).map((o) => o.rule)).toEqual([
      'flatTension',
      'missingBeats',
    ]);
  });
});
