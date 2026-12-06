import type { DialogueLine } from '../screenplay/types';

export const SPOKEN_WORDS_PER_SECOND = 2.5;
export const MIN_DIALOGUE_SECONDS = 1.5;
export const ACTION_BASE_SECONDS = 2;
export const ACTION_SECONDS_PER_WORD = 0.2;
export const MAX_ACTION_SECONDS = 8;
export const SILENT_SECONDS = 2;
export const INSERT_SECONDS = 1.5;

export function countWords(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Rounds up to the next half second. */
export const ceilHalf = (seconds: number) => Math.ceil(seconds * 2 - 1e-9) / 2;

export function dialogueSeconds(lines: readonly DialogueLine[]): number {
  const words = lines.reduce((n, l) => n + countWords(l.text), 0);
  return Math.max(MIN_DIALOGUE_SECONDS, ceilHalf(words / SPOKEN_WORDS_PER_SECOND));
}

export function actionSeconds(text: string): number {
  return Math.min(MAX_ACTION_SECONDS, ceilHalf(ACTION_BASE_SECONDS + ACTION_SECONDS_PER_WORD * countWords(text)));
}

/** Splits speech into sentences, keeping their punctuation (handles ¿? and ¡!). */
export function splitSentences(text: string): string[] {
  const parts = text.match(/[^.!?…]+(?:[.!?…]+["'»”)]*|$)/g) ?? [];
  return parts.map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
}
