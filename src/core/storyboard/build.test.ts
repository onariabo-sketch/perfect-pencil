import { describe, expect, it } from 'vitest';
import { FOUNDER_SCENE, CLEAN_SCRIPT } from '../screenplay/fixtures';
import { buildStoryboard, isStale, storyboardByParagraphs, textFingerprint } from './build';

describe('buildStoryboard', () => {
  it('builds the founder scene and reports the notes left out', () => {
    const r = buildStoryboard(FOUNDER_SCENE);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    expect(r.storyboard.scenes.map((s) => s.shots.length)).toEqual([20, 5, 5]);
    expect(r).toMatchObject({ ignoredAfterEnd: 5, endMarker: 'FADE TO BLACK.' });
    expect(r.storyboard.sourceFingerprint).toBe(textFingerprint(FOUNDER_SCENE));
  });

  it('refuses text with no headings and no dialogue, and offers paragraphs instead', () => {
    const notes = 'Una ciudad bajo la lluvia.\nAlguien corre por un callejón.\nSe apaga una luz.';
    expect(buildStoryboard(notes)).toEqual({ kind: 'noStructure' });
    expect(buildStoryboard('  \n ')).toEqual({ kind: 'empty' });
    const sb = storyboardByParagraphs(notes);
    expect(sb.scenes[0]?.shots.map((s) => s.text)).toEqual([
      'Una ciudad bajo la lluvia.',
      'Alguien corre por un callejón.',
      'Se apaga una luz.',
    ]);
    expect(storyboardByParagraphs('Uno\ndos\n\nTres').scenes[0]?.shots.map((s) => s.text)).toEqual(['Uno dos', 'Tres']);
  });

  it('notices when the text changed after generating', () => {
    const r = buildStoryboard(CLEAN_SCRIPT);
    if (r.kind !== 'ok') throw new Error(r.kind);
    expect(isStale(r.storyboard, CLEAN_SCRIPT)).toBe(false);
    expect(isStale(r.storyboard, `${CLEAN_SCRIPT}\nMás texto.`)).toBe(true);
    expect(isStale({ scenes: [] }, 'x')).toBe(false); // older storyboards without a fingerprint
  });
});
