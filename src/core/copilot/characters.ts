import type { Narrative } from '../narrative/types';
import type { Storyboard } from '../storyboard/types';

/** Speakers per scene, in scene order. Characters are detected only by who speaks. */
export interface CastScene {
  id: string;
  speakers: Set<string>;
}

const SPEAKER_LINE = /^([\p{Lu}][\p{Lu}\p{N} .'’-]{0,30}?)\s*(?:\([^)]*\))?\s*:\s+\S/u;

export function castFromStoryboard(sb: Storyboard): CastScene[] {
  return sb.scenes.map((scene) => ({
    id: scene.id,
    speakers: new Set(scene.shots.flatMap((shot) => shot.lines.map((l) => l.character))),
  }));
}

/** Narrative summaries carry dialogue as "NAME: line" when they come from a screenplay. */
export function castFromNarrative(n: Narrative): CastScene[] {
  return n.scenes.map((scene) => ({
    id: scene.id,
    speakers: new Set(
      scene.summary
        .split('\n')
        .map((line) => SPEAKER_LINE.exec(line.trim())?.[1]?.trim())
        .filter((name): name is string => Boolean(name) && name === name!.toLocaleUpperCase('es')),
    ),
  }));
}
