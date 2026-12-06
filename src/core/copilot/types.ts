import type { Narrative } from '../narrative/types';
import type { Discipline } from '../project';
import type { Storyboard } from '../storyboard/types';

/** Tantō voice register (spec: three_registers). */
export type Register = 'formal' | 'intermediate' | 'informal';
export const REGISTERS: readonly Register[] = ['formal', 'intermediate', 'informal'];
export const DEFAULT_REGISTER: Register = 'intermediate';

export type RuleId = 'flatTension' | 'missingBeats' | 'dialogueOverflow' | 'characterGap';

/** Message variants; each has a text per register in the translation files. */
export type MessageId = 'flatTension' | 'missingBeats' | 'dialogueOverflow' | 'characterGap' | 'characterGone';

export interface Observation {
  /** Fingerprint of the situation: it changes when the situation changes. */
  id: string;
  rule: RuleId;
  message: MessageId;
  /** Scene or shot ids the observation points to (first one is the jump target). */
  targetIds: string[];
  /** Raw values; the UI turns them into text. */
  params: Record<string, string | number>;
}

export interface CopilotInput {
  discipline: Discipline;
  storyboard?: Storyboard;
  narrative?: Narrative;
}

/**
 * Source of Tantō observations. The prototype uses deterministic rules;
 * a language-model provider can implement the same interface later.
 */
export interface CopilotProvider {
  analyze(input: CopilotInput): Promise<Observation[]>;
}
