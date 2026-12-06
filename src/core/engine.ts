import type { Discipline } from './project';

/**
 * Narrative engine that processes a project's source text (spec: Screen 1).
 * - cinematic: shot-by-shot screenplay breakdown (storyboard).
 * - dramaticCurve: scene cards on a tension curve (serialized works).
 */
export type Engine = 'cinematic' | 'dramaticCurve';

const ENGINE_BY_DISCIPLINE: Record<Discipline, Engine> = {
  storyboard: 'cinematic',
  manga: 'dramaticCurve',
  webtoon: 'dramaticCurve',
  comic: 'dramaticCurve',
  manhua: 'dramaticCurve',
};

export function engineFor(discipline: Discipline): Engine {
  return ENGINE_BY_DISCIPLINE[discipline];
}
