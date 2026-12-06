import { engineFor } from '../engine';
import { castFromNarrative, castFromStoryboard } from './characters';
import { characterGaps, dialogueOverflow, flatTension, missingBeats } from './rules';
import type { CopilotInput, CopilotProvider, Observation } from './types';

/** Deterministic Tantō: runs the rules that apply to the project's engine. */
export function analyzeWithRules(input: CopilotInput): Observation[] {
  if (engineFor(input.discipline) === 'cinematic') {
    if (!input.storyboard) return [];
    return [...dialogueOverflow(input.storyboard), ...characterGaps(castFromStoryboard(input.storyboard))];
  }
  if (!input.narrative) return [];
  return [
    ...flatTension(input.narrative),
    ...missingBeats(input.narrative),
    ...characterGaps(castFromNarrative(input.narrative)),
  ];
}

export const rulesCopilot: CopilotProvider = {
  analyze: async (input) => analyzeWithRules(input),
};
