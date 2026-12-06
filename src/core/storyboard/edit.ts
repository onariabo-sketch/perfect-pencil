import { newId } from '../id';
import type { DialogueLine } from '../screenplay/types';
import { createNode } from './generate';
import { dialogueSeconds, splitSentences } from './timing';
import type { Shot, Storyboard, StoryboardScene } from './types';

/** Pure edits: every function returns a new storyboard and never mutates. */

function mapScene(sb: Storyboard, sceneId: string, fn: (s: StoryboardScene) => StoryboardScene): Storyboard {
  return { scenes: sb.scenes.map((s) => (s.id === sceneId ? fn(s) : s)) };
}

function locate(sb: Storyboard, shotId: string): { scene: StoryboardScene; index: number } | null {
  for (const scene of sb.scenes) {
    const index = scene.shots.findIndex((s) => s.id === shotId);
    if (index >= 0) return { scene, index };
  }
  return null;
}

export function updateShot(sb: Storyboard, shotId: string, patch: Partial<Omit<Shot, 'id' | 'kind'>>): Storyboard {
  const at = locate(sb, shotId);
  if (!at) return sb;
  return mapScene(sb, at.scene.id, (s) => ({
    ...s,
    shots: s.shots.map((shot) => (shot.id === shotId ? { ...shot, ...patch } : shot)),
  }));
}

export function deleteShot(sb: Storyboard, shotId: string): Storyboard {
  const at = locate(sb, shotId);
  if (!at) return sb;
  return mapScene(sb, at.scene.id, (s) => ({ ...s, shots: s.shots.filter((shot) => shot.id !== shotId) }));
}

export function addNode(sb: Storyboard, sceneId: string, kind: 'silent' | 'insert'): Storyboard {
  return mapScene(sb, sceneId, (s) => ({ ...s, shots: [...s.shots, createNode(kind)] }));
}

export function moveShot(sb: Storyboard, sceneId: string, from: number, to: number): Storyboard {
  return mapScene(sb, sceneId, (s) => {
    if (from === to || from < 0 || to < 0 || from >= s.shots.length || to >= s.shots.length) return s;
    const shots = [...s.shots];
    const [moved] = shots.splice(from, 1);
    if (moved) shots.splice(to, 0, moved);
    return { ...s, shots };
  });
}

/** Speech units a dialogue shot can be split into: one per line, or per sentence for a single line. */
function splitUnits(shot: Shot): DialogueLine[] {
  if (shot.lines.length > 1) return shot.lines;
  const [line] = shot.lines;
  if (!line) return [];
  return splitSentences(line.text).map((text, i) =>
    i === 0 ? { ...line, text } : { character: line.character, ...(line.extension ? { extension: line.extension } : {}), text },
  );
}

export function canSplit(sb: Storyboard, shotId: string): boolean {
  const at = locate(sb, shotId);
  const shot = at?.scene.shots[at.index];
  return shot?.kind === 'dialogue' && splitUnits(shot).length > 1;
}

/** Stretches one dialogue shot into several (e.g. to cut to reactions between them). */
export function splitDialogue(sb: Storyboard, shotId: string): Storyboard {
  const at = locate(sb, shotId);
  const shot = at?.scene.shots[at.index];
  if (!at || !shot || !canSplit(sb, shotId)) return sb;
  const pieces: Shot[] = splitUnits(shot).map((line, i) => ({
    ...shot,
    id: i === 0 ? shot.id : newId(),
    lines: [line],
    duration: dialogueSeconds([line]),
  }));
  return mapScene(sb, at.scene.id, (s) => ({
    ...s,
    shots: [...s.shots.slice(0, at.index), ...pieces, ...s.shots.slice(at.index + 1)],
  }));
}

export function canMergeWithNext(sb: Storyboard, shotId: string): boolean {
  const at = locate(sb, shotId);
  if (!at) return false;
  const shot = at.scene.shots[at.index];
  const next = at.scene.shots[at.index + 1];
  return shot?.kind === 'dialogue' && next?.kind === 'dialogue';
}

/** Compresses this dialogue shot and the next one into one sustained shot. */
export function mergeWithNext(sb: Storyboard, shotId: string): Storyboard {
  if (!canMergeWithNext(sb, shotId)) return sb;
  const at = locate(sb, shotId)!;
  const shot = at.scene.shots[at.index]!;
  const next = at.scene.shots[at.index + 1]!;
  const lines = [...shot.lines, ...next.lines];
  const merged: Shot = { ...shot, lines, duration: dialogueSeconds(lines) };
  return mapScene(sb, at.scene.id, (s) => ({
    ...s,
    shots: [...s.shots.slice(0, at.index), merged, ...s.shots.slice(at.index + 2)],
  }));
}

export function sceneDuration(scene: StoryboardScene): number {
  return scene.shots.reduce((sum, s) => sum + s.duration, 0);
}

export function totalDuration(sb: Storyboard): number {
  return sb.scenes.reduce((sum, s) => sum + sceneDuration(s), 0);
}

export function shotCount(sb: Storyboard): number {
  return sb.scenes.reduce((n, s) => n + s.shots.length, 0);
}
