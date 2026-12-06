import type { Narrative } from '../narrative/types';
import { TEMPLATES, expectedSlot } from '../narrative/templates';
import type { Storyboard } from '../storyboard/types';
import { SPOKEN_WORDS_PER_SECOND, ceilHalf, countWords } from '../storyboard/timing';
import type { CastScene } from './characters';
import type { Observation } from './types';

export const FLAT_MIN_SCENES = 3;
export const FLAT_MAX_SPREAD = 1;
export const DIALOGUE_TOLERANCE = 1.1;
export const CHARACTER_GAP_SCENES = 4;

/** 3+ consecutive scenes whose tension varies by at most 1 point. */
export function flatTension(n: Narrative): Observation[] {
  const out: Observation[] = [];
  const scenes = n.scenes;
  let i = 0;
  while (i < scenes.length) {
    let min = scenes[i]!.tension;
    let max = min;
    let j = i + 1;
    while (j < scenes.length) {
      const t = scenes[j]!.tension;
      if (Math.max(max, t) - Math.min(min, t) > FLAT_MAX_SPREAD) break;
      min = Math.min(min, t);
      max = Math.max(max, t);
      j++;
    }
    if (j - i >= FLAT_MIN_SCENES) {
      const run = scenes.slice(i, j);
      out.push({
        id: `flatTension:${run.map((s) => `${s.id}=${s.tension}`).join(',')}`,
        rule: 'flatTension',
        message: 'flatTension',
        targetIds: run.map((s) => s.id),
        params: { from: i + 1, to: j, min, max },
      });
      i = j;
    } else {
      i++;
    }
  }
  return out;
}

/** Beats of the chosen template not assigned to any scene, grouped in one observation. */
export function missingBeats(n: Narrative): Observation[] {
  if (n.scenes.length === 0) return [];
  const assigned = new Set(n.scenes.map((s) => s.beatId).filter(Boolean));
  const missing = TEMPLATES[n.templateId].beats.filter((b) => !assigned.has(b.id));
  if (missing.length === 0) return [];
  const first = missing[0]!;
  const target = n.scenes[Math.round(expectedSlot(first.position, n.scenes.length))];
  return [
    {
      id: `missingBeats:${n.templateId}:${missing.map((b) => b.id).join(',')}`,
      rule: 'missingBeats',
      message: 'missingBeats',
      targetIds: target ? [target.id] : [],
      params: { template: n.templateId, beats: missing.map((b) => b.id).join(','), count: missing.length },
    },
  ];
}

/** Dialogue shots whose speech needs clearly more time than the shot lasts. */
export function dialogueOverflow(sb: Storyboard): Observation[] {
  const out: Observation[] = [];
  sb.scenes.forEach((scene, si) => {
    scene.shots.forEach((shot, i) => {
      if (shot.kind !== 'dialogue') return;
      const words = shot.lines.reduce((n, l) => n + countWords(l.text), 0);
      const needed = words / SPOKEN_WORDS_PER_SECOND;
      if (needed <= shot.duration * DIALOGUE_TOLERANCE) return;
      out.push({
        id: `dialogueOverflow:${shot.id}:${shot.duration}:${words}`,
        rule: 'dialogueOverflow',
        message: 'dialogueOverflow',
        targetIds: [shot.id, scene.id],
        params: { shot: `${si + 1}.${i + 1}`, duration: shot.duration, needed: ceilHalf(needed) },
      });
    });
  });
  return out;
}

/**
 * Secondary characters (2+ scenes, not the most present) absent for 4+
 * consecutive scenes between appearances, or for the last 4+ scenes.
 */
export function characterGaps(cast: CastScene[]): Observation[] {
  const appearances = new Map<string, number[]>();
  cast.forEach((scene, i) => {
    for (const name of scene.speakers) appearances.set(name, [...(appearances.get(name) ?? []), i]);
  });
  const top = Math.max(0, ...[...appearances.values()].map((a) => a.length));
  const out: Observation[] = [];

  for (const [name, idx] of appearances) {
    if (idx.length < 2 || idx.length === top) continue;
    for (let k = 1; k < idx.length; k++) {
      const gap = idx[k]! - idx[k - 1]! - 1;
      if (gap >= CHARACTER_GAP_SCENES) {
        const from = idx[k - 1]! + 1;
        out.push({
          id: `characterGap:${name}:${cast[from]!.id}:${gap}`,
          rule: 'characterGap',
          message: 'characterGap',
          targetIds: [cast[from]!.id],
          params: { name, from: from + 1, to: idx[k]! },
        });
      }
    }
    const last = idx[idx.length - 1]!;
    const remaining = cast.length - 1 - last;
    if (remaining >= CHARACTER_GAP_SCENES) {
      out.push({
        id: `characterGone:${name}:${cast[last]!.id}:${remaining}`,
        rule: 'characterGap',
        message: 'characterGone',
        targetIds: [cast[last]!.id],
        params: { name, last: last + 1, count: remaining },
      });
    }
  }
  return out;
}
