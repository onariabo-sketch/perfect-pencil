export type TemplateId = 'threeAct' | 'kishotenketsu' | 'herosJourney' | 'villainsPath' | 'hermitsPath';

export interface Beat {
  /** Unique inside its template; names live in the translation files. */
  id: string;
  /** Expected place in the story, 0 (start) to 1 (end). */
  position: number;
  /** Optional span the beat covers (e.g. Kishōtenketsu acts). */
  range?: readonly [number, number];
}

export interface NarrativeTemplate {
  id: TemplateId;
  beats: readonly Beat[];
}

export const MIN_TENSION = 0;
export const MAX_TENSION = 10;
export const DEFAULT_TENSION = 5;

export interface NarrativeScene {
  id: string;
  title: string;
  summary: string;
  /** 0–10, set by the author. */
  tension: number;
  /** Beat of the active template this scene fulfils, if any. */
  beatId?: string;
}

export interface Narrative {
  templateId: TemplateId;
  scenes: NarrativeScene[];
  /** Fingerprint of the source text the scenes were generated from. */
  sourceFingerprint?: string;
}
