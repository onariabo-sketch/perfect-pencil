import { REGISTERS, type Register } from '../copilot/types';
import { engineFor, type Engine } from '../engine';
import { CANVAS_SHARE, type LayoutMode } from '../layout';
import { isDiscipline, type Discipline } from '../project';
import { LOCALES, type Locale } from '../../i18n';

/**
 * Setup questionnaire of the mandatory onboarding (spec: didactic_onboarding).
 * The recommended profile is built with fixed rules; no language model.
 */
export type Experience = 'beginner' | 'someWorks' | 'professional';
export const EXPERIENCES: readonly Experience[] = ['beginner', 'someWorks', 'professional'];

/**
 * General language preference. Same list as the UI locales, so a new locale
 * shows up here too. Only Chilean Spanish exists today.
 */
export type Dialect = Locale;
export const DIALECTS: readonly Dialect[] = LOCALES;

export interface Answers {
  discipline: Discipline;
  hardware: LayoutMode;
  experience: Experience;
  register: Register;
  dialect: Dialect;
  /** Tamagotchi workshop companion. Stored only; the widget is not built yet. */
  companion: boolean;
}

export type QuestionId = keyof Answers;

/** Question order in the questionnaire. */
export const QUESTIONS: readonly QuestionId[] = [
  'discipline',
  'hardware',
  'experience',
  'register',
  'dialect',
  'companion',
];

/** Options offered for each question, in display order. */
export const OPTIONS: { [K in QuestionId]: readonly Answers[K][] } = {
  discipline: ['manga', 'webtoon', 'comic', 'manhua', 'storyboard'],
  hardware: ['pcOnly', 'pcWithScreenlessTablet', 'tabletOnly'],
  experience: EXPERIENCES,
  register: REGISTERS,
  dialect: DIALECTS,
  companion: [true, false],
};

/** Partially answered questionnaire. Single-option questions start answered. */
export type Draft = Partial<Answers>;

export function initialDraft(): Draft {
  return { dialect: 'es-CL' };
}

export function isComplete(draft: Draft): draft is Answers {
  return QUESTIONS.every((q) => draft[q] !== undefined);
}

/** Recommended configuration derived from the answers, shown for review. */
export interface Profile extends Answers {
  engine: Engine;
  /** Canvas share (%) of the chosen layout mode with both panels open. */
  canvasPercent: number;
}

export function buildProfile(answers: Answers): Profile {
  return {
    ...answers,
    engine: engineFor(answers.discipline),
    canvasPercent: CANVAS_SHARE[answers.hardware],
  };
}

/**
 * What is persisted besides the layout mode and register, which keep their own
 * keys because the top bar and the Tantō panel change them directly.
 */
export interface StoredProfile {
  discipline: Discipline;
  experience: Experience;
  dialect: Dialect;
  companion: boolean;
}

export function toStored(answers: Answers): StoredProfile {
  const { discipline, experience, dialect, companion } = answers;
  return { discipline, experience, dialect, companion };
}

/** Validates data read from storage; null means onboarding must run. */
export function parseStoredProfile(value: unknown): StoredProfile | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!isDiscipline(v.discipline)) return null;
  if (!(EXPERIENCES as readonly unknown[]).includes(v.experience)) return null;
  if (!(DIALECTS as readonly unknown[]).includes(v.dialect)) return null;
  if (typeof v.companion !== 'boolean') return null;
  return {
    discipline: v.discipline,
    experience: v.experience as Experience,
    dialect: v.dialect as Dialect,
    companion: v.companion,
  };
}

