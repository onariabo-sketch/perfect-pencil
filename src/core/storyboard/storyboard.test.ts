import { describe, expect, it } from 'vitest';
import { CLEAN_SCRIPT, MESSY_SCRIPT, NODES_SCRIPT } from '../screenplay/fixtures';
import { parseScreenplay } from '../screenplay/parser';
import {
  addNode,
  canMergeWithNext,
  canSplit,
  deleteShot,
  mergeWithNext,
  moveShot,
  sceneDuration,
  splitDialogue,
  totalDuration,
  updateShot,
} from './edit';
import { generateStoryboard } from './generate';
import { actionSeconds, dialogueSeconds, splitSentences } from './timing';
import type { Storyboard } from './types';

const fromScript = (text: string) => generateStoryboard(parseScreenplay(text));
const types = (sb: Storyboard, scene = 0) => sb.scenes[scene]?.shots.map((s) => s.shotType);

describe('timing', () => {
  it('estimates dialogue at 2.5 words per second, min 1.5 s', () => {
    expect(dialogueSeconds([{ character: 'A', text: 'Hola.' }])).toBe(1.5);
    expect(dialogueSeconds([{ character: 'A', text: 'uno dos tres cuatro cinco seis siete' }])).toBe(3);
  });

  it('estimates actions at 2 s + 0.2 s per word, max 8 s', () => {
    expect(actionSeconds('Mara abre la carpeta.')).toBe(3);
    expect(actionSeconds('palabra '.repeat(100))).toBe(8);
  });

  it('splits sentences keeping Spanish punctuation', () => {
    expect(splitSentences('¿Hay alguien? No. ¡Responde!')).toEqual(['¿Hay alguien?', 'No.', '¡Responde!']);
  });
});

describe('generateStoryboard', () => {
  it('creates one shot per action/dialogue and skips transitions', () => {
    const sb = fromScript(CLEAN_SCRIPT);
    expect(sb.scenes.map((s) => s.shots.length)).toEqual([5, 1]);
    expect(sb.scenes[0]?.shots.map((s) => s.kind)).toEqual(['action', 'action', 'dialogue', 'dialogue', 'dialogue']);
  });

  it('suggests framing: wide opener, medium action, close-up, over-the-shoulder exchange', () => {
    const sb = fromScript(CLEAN_SCRIPT);
    expect(types(sb)).toEqual(['wide', 'medium', 'closeUp', 'overTheShoulder', 'overTheShoulder']);
    expect(types(sb, 1)).toEqual(['wide']);
  });

  it('uses extreme close-ups for charged lines and native nodes', () => {
    const sb = fromScript(NODES_SCRIPT);
    expect(sb.scenes[0]?.shots.map((s) => [s.kind, s.shotType])).toEqual([
      ['action', 'wide'],
      ['silent', 'closeUp'],
      ['insert', 'extremeCloseUp'],
      ['dialogue', 'closeUp'],
      ['dialogue', 'extremeCloseUp'], // (susurra)
      ['dialogue', 'extremeCloseUp'], // ¡No!
    ]);
  });

  it('defaults camera to static and fills durations', () => {
    const sb = fromScript(MESSY_SCRIPT);
    const shots = sb.scenes.flatMap((s) => s.shots);
    expect(shots.every((s) => s.camera === 'static' && s.duration > 0)).toBe(true);
    expect(totalDuration(sb)).toBe(shots.reduce((n, s) => n + s.duration, 0));
  });
});

describe('dialogue control', () => {
  const sb = fromScript(NODES_SCRIPT);
  const scene = sb.scenes[0]!;
  const longLine = scene.shots[3]!; // four sentences by LUCÍA

  it('splits a dialogue shot into one shot per sentence', () => {
    expect(canSplit(sb, longLine.id)).toBe(true);
    const split = splitDialogue(sb, longLine.id);
    const texts = split.scenes[0]!.shots.slice(3, 7).map((s) => s.lines[0]?.text);
    expect(texts).toEqual(['No es la pose.', 'Es el peso.', 'El personaje no pisa el suelo.', 'Lo sabía desde el lunes.']);
    expect(split.scenes[0]!.shots).toHaveLength(scene.shots.length + 3);
  });

  it('cannot split a one-sentence line or a non-dialogue shot', () => {
    expect(canSplit(sb, scene.shots[4]!.id)).toBe(false);
    expect(canSplit(sb, scene.shots[0]!.id)).toBe(false);
  });

  it('merges consecutive dialogue shots into one sustained shot', () => {
    const diego = scene.shots[4]!;
    expect(canMergeWithNext(sb, diego.id)).toBe(true);
    const merged = mergeWithNext(sb, diego.id);
    const shot = merged.scenes[0]!.shots[4]!;
    expect(shot.lines.map((l) => l.character)).toEqual(['DIEGO', 'LUCÍA']);
    expect(merged.scenes[0]!.shots).toHaveLength(scene.shots.length - 1);
    expect(canMergeWithNext(sb, scene.shots[5]!.id)).toBe(false); // last shot
  });

  it('splitting a merged shot separates its lines again', () => {
    const diego = scene.shots[4]!;
    const roundTrip = splitDialogue(mergeWithNext(sb, diego.id), diego.id);
    expect(roundTrip.scenes[0]!.shots.slice(4).map((s) => s.lines[0]?.text)).toEqual(['Entonces bórralo todo.', '¡No!']);
  });
});

describe('editing', () => {
  const sb = fromScript(CLEAN_SCRIPT);
  const scene = sb.scenes[0]!;

  it('updates shot type, camera and duration without mutating', () => {
    const id = scene.shots[1]!.id;
    const next = updateShot(sb, id, { shotType: 'closeUp', camera: 'dolly', duration: 4.5 });
    expect(next.scenes[0]!.shots[1]).toMatchObject({ shotType: 'closeUp', camera: 'dolly', duration: 4.5 });
    expect(scene.shots[1]!.camera).toBe('static');
  });

  it('adds native nodes at the end of a scene', () => {
    const next = addNode(sb, scene.id, 'silent');
    expect(next.scenes[0]!.shots.at(-1)).toMatchObject({ kind: 'silent', duration: 2 });
  });

  it('reorders and deletes shots', () => {
    const ids = scene.shots.map((s) => s.id);
    const moved = moveShot(sb, scene.id, 0, 2);
    expect(moved.scenes[0]!.shots.map((s) => s.id)).toEqual([ids[1], ids[2], ids[0], ids[3], ids[4]]);
    const deleted = deleteShot(sb, ids[0]!);
    expect(deleted.scenes[0]!.shots).toHaveLength(4);
    expect(sceneDuration(deleted.scenes[0]!)).toBeLessThan(sceneDuration(scene));
  });
});
