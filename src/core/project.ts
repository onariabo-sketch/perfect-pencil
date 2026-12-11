import type { Locale } from '../i18n';

/** Graphic disciplines supported by Perfect Pencil (spec: native_presets). */
export type Discipline = 'manga' | 'webtoon' | 'comic' | 'manhua' | 'storyboard';

export const DISCIPLINES: readonly Discipline[] = [
  'manga',
  'webtoon',
  'comic',
  'manhua',
  'storyboard',
];

export interface Project {
  id: string;
  name: string;
  discipline: Discipline;
  /** Language and variant of this project; absent = follows the general preference. */
  locale?: Locale;
  /** Epoch milliseconds. */
  createdAt: number;
  updatedAt: number;
}

export const MAX_PROJECT_NAME_LENGTH = 80;

/** Trims and validates a project name. Returns null when unusable. */
export function normalizeProjectName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0) return null;
  return name.slice(0, MAX_PROJECT_NAME_LENGTH);
}

export function isDiscipline(value: unknown): value is Discipline {
  return typeof value === 'string' && (DISCIPLINES as readonly string[]).includes(value);
}
