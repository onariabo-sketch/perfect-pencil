import type { Narrative } from '../narrative/types';
import { shotCount } from '../storyboard/edit';
import type { Storyboard } from '../storyboard/types';

/** What the Tantō looked at in its last review, so the panel can say it. */
export interface ReviewScope {
  scenes: number;
  shots: number;
}

export function reviewScope(narrative: Narrative | undefined, storyboard: Storyboard | undefined): ReviewScope {
  return {
    scenes: narrative?.scenes.length ?? storyboard?.scenes.length ?? 0,
    shots: storyboard ? shotCount(storyboard) : 0,
  };
}
