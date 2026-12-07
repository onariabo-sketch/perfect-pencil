import { describe, expect, it } from 'vitest';
import { analyzeWithRules } from './copilot/rulesCopilot';
import { assignBeat, updateScene } from './narrative/edit';
import { updateShot } from './storyboard/edit';
import { buildSamples, SAMPLE_TENSIONS } from './samples';

const [testScene, manga, storyboard] = buildSamples({ storyboard: 'SB', manga: 'MG', testScene: 'TS' });

describe('sample projects', () => {
  it('includes the founder test scene, already broken into shots', () => {
    expect(testScene).toMatchObject({ name: 'TS', discipline: 'storyboard' });
    expect(testScene!.storyboard!.scenes[0]?.shots).toHaveLength(25);
    expect(testScene!.storyboard!.sourceFingerprint).toBeDefined();
  });

  it('builds a storyboard with every kind of shot', () => {
    expect(storyboard).toMatchObject({ name: 'SB', discipline: 'storyboard' });
    const sb = storyboard!.storyboard!;
    expect(sb.scenes).toHaveLength(3);
    const kinds = new Set(sb.scenes.flatMap((s) => s.shots.map((shot) => shot.kind)));
    expect(kinds).toEqual(new Set(['action', 'dialogue', 'silent', 'insert']));
  });

  it('gives the Tantō nothing to flag on the storyboard', () => {
    expect(analyzeWithRules({ discipline: 'storyboard', storyboard: storyboard!.storyboard })).toEqual([]);
  });

  it('builds an eight-scene manga curve with the author tensions and four beats', () => {
    const n = manga!.narrative!;
    expect(n.scenes.map((s) => s.tension)).toEqual([...SAMPLE_TENSIONS]);
    expect(n.scenes.map((s) => s.title)[0]).toBe('La isla sin faro');
    expect(n.scenes.filter((s) => s.beatId).map((s) => s.beatId)).toEqual([
      'incitingIncident',
      'plotPoint1',
      'allIsLost',
      'climax',
    ]);
  });

  it('leaves exactly a flat stretch and the missing midpoint for the demo', () => {
    const obs = analyzeWithRules({ discipline: 'manga', narrative: manga!.narrative });
    expect(obs.map((o) => [o.rule, o.params])).toEqual([
      ['flatTension', { from: 3, to: 5, min: 5, max: 6 }],
      ['missingBeats', { template: 'threeAct', beats: 'midpoint', count: 1 }],
    ]);
  });

  it('keeps the demo script steps true (docs/DEMO_60S.md)', () => {
    const sb = storyboard!.storyboard!;
    const shot = sb.scenes[1]!.shots[3]!;
    const [overflow] = analyzeWithRules({ discipline: 'storyboard', storyboard: updateShot(sb, shot.id, { duration: 2 }) });
    expect(overflow?.params).toEqual({ shot: '2.4', duration: 2, needed: 4 });

    const n = manga!.narrative!;
    const five = n.scenes[4]!.id;
    const fixed = assignBeat(updateScene(n, five, { tension: 3 }), five, 'midpoint');
    expect(analyzeWithRules({ discipline: 'manga', narrative: fixed })).toEqual([]);
  });
});
