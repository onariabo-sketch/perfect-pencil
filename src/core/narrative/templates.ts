import type { NarrativeTemplate, TemplateId } from './types';

/**
 * Narrative frameworks (spec: built_in_narrative_frameworks).
 * 3 acts and Kishōtenketsu beats come from the spec; the Hero's Journey uses
 * the common 12-stage adaptation of Campbell; the Villain's and Hermit's paths
 * use beats approved by the founder on 2026-12-06.
 */
export const TEMPLATES: Record<TemplateId, NarrativeTemplate> = {
  threeAct: {
    id: 'threeAct',
    beats: [
      { id: 'incitingIncident', position: 0.12 },
      { id: 'plotPoint1', position: 0.25 },
      { id: 'midpoint', position: 0.5 },
      { id: 'allIsLost', position: 0.75 },
      { id: 'climax', position: 0.9 },
    ],
  },
  kishotenketsu: {
    id: 'kishotenketsu',
    beats: [
      { id: 'ki', position: 0.125, range: [0, 0.25] },
      { id: 'sho', position: 0.375, range: [0.25, 0.5] },
      { id: 'ten', position: 0.625, range: [0.5, 0.75] },
      { id: 'ketsu', position: 0.875, range: [0.75, 1] },
    ],
  },
  herosJourney: {
    id: 'herosJourney',
    beats: [
      { id: 'ordinaryWorld', position: 0.04 },
      { id: 'callToAdventure', position: 0.1 },
      { id: 'refusal', position: 0.15 },
      { id: 'mentor', position: 0.2 },
      { id: 'threshold', position: 0.25 },
      { id: 'tests', position: 0.37 },
      { id: 'approach', position: 0.45 },
      { id: 'ordeal', position: 0.5 },
      { id: 'reward', position: 0.6 },
      { id: 'roadBack', position: 0.75 },
      { id: 'resurrection', position: 0.9 },
      { id: 'returnWithElixir', position: 0.98 },
    ],
  },
  villainsPath: {
    id: 'villainsPath',
    beats: [
      { id: 'originWound', position: 0.08 },
      { id: 'firstTransgression', position: 0.2 },
      { id: 'pointOfNoReturn', position: 0.4 },
      { id: 'riseToPower', position: 0.6 },
      { id: 'lossOfHumanity', position: 0.75 },
      { id: 'downfall', position: 0.9 },
      { id: 'consequence', position: 1 },
    ],
  },
  hermitsPath: {
    id: 'hermitsPath',
    beats: [
      { id: 'breakWithWorld', position: 0.1 },
      { id: 'isolation', position: 0.25 },
      { id: 'discipline', position: 0.45 },
      { id: 'innerCrisis', position: 0.65 },
      { id: 'revelation', position: 0.8 },
      { id: 'transformedReturn', position: 0.95 },
    ],
  },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];
export const DEFAULT_TEMPLATE: TemplateId = 'threeAct';

/** Fractional card index where a beat is expected, for `count` scenes. */
export function expectedSlot(position: number, count: number): number {
  return count <= 1 ? 0 : position * (count - 1);
}

/** Nearest card (1-based) where a beat should land. */
export function expectedScene(position: number, count: number): number {
  return Math.round(expectedSlot(position, count)) + 1;
}

export function isBeatOf(templateId: TemplateId, beatId: string): boolean {
  return TEMPLATES[templateId].beats.some((b) => b.id === beatId);
}
