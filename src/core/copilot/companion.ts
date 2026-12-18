import type { MessageId, Observation, Register } from './types';

/**
 * Tamagotchi mode: Tantō as a small on-screen companion (decision A, 11-12-2026).
 * Same rules as Tantō: it reacts to the work, never fakes affection, never
 * comments on the author's life, and goes quiet with Stealth Mode.
 */
export type Mood = 'calm' | 'attentive' | 'pleased' | 'teasing' | 'quiet' | 'thinking';

/** The thinking face stays at least this long, so a quick review is still seen. */
export const THINKING_MIN_MS = 900;
/** How long the companion looks pleased after the author fixes something. */
export const PLEASED_MS = 4_000;
/** Minimum gap between two jokes. */
export const TEASE_COOLDOWN_MS = 10 * 60_000;
/** A stroke this recent means the author is drawing: no jokes until a pause. */
export const FLOW_QUIET_MS = 20_000;
/** Undos within this window that count as one streak. */
export const UNDO_WINDOW_MS = 60_000;
/** Undos in one streak that earn a joke. */
export const UNDO_STREAK = 12;
/** No jokes in the first minutes of a session: the author is just settling in. */
export const FIRST_TEASE_AFTER_MS = 2 * 60_000;
/** How long a joke stays on screen. */
export const TEASE_VISIBLE_MS = 9_000;

export interface MoodInput {
  silenced: boolean;
  visibleCount: number;
  teasing: boolean;
  pleasedUntil: number;
  now: number;
  /** Tantō is reviewing the work (optional: false when left out). */
  thinking?: boolean;
}

export function moodFor({ silenced, visibleCount, teasing, pleasedUntil, now, thinking = false }: MoodInput): Mood {
  if (silenced) return 'quiet';
  if (teasing) return 'teasing';
  if (now < pleasedUntil) return 'pleased';
  if (thinking) return 'thinking';
  return visibleCount > 0 ? 'attentive' : 'calm';
}

/** Fewer observations than before means the author solved one: a small milestone. */
export function solvedOne(previousCount: number, count: number): boolean {
  return count < previousCount;
}

export interface TeaseGate {
  companion: boolean;
  register: Register;
  silenced: boolean;
  /** Last joke shown, or null if none this session. */
  lastTeaseAt: number | null;
  /** Last stroke drawn, or null if none this session. */
  lastStrokeAt: number | null;
  now: number;
}

/** Jokes need Tamagotchi mode and the informal register, and yield to Stealth Mode and flow. */
export function canTease(g: TeaseGate): boolean {
  if (!g.companion || g.register !== 'informal' || g.silenced) return false;
  if (g.lastStrokeAt !== null && g.now - g.lastStrokeAt < FLOW_QUIET_MS) return false;
  return g.lastTeaseAt === null || g.now - g.lastTeaseAt >= TEASE_COOLDOWN_MS;
}

/** Undos inside the window ending now (times in ms, any order). */
export function undoStreak(undoTimes: readonly number[], now: number): number {
  return undoTimes.filter((t) => now - t <= UNDO_WINDOW_MS && t <= now).length;
}

/** Keeps only undo times that can still count, so the list stays short. */
export function pruneUndos(undoTimes: readonly number[], now: number): number[] {
  return undoTimes.filter((t) => now - t <= UNDO_WINDOW_MS);
}

export type TeaseId = 'undoStreak' | MessageId;

export interface Tease {
  id: TeaseId;
  /** Which of the joke's variants to use. */
  variant: number;
  params: Record<string, string | number>;
  /** Fingerprint, so the same situation is never joked about twice. */
  key: string;
}

/** Deterministic variant pick, so tests and the demo are repeatable. */
export function pickVariant(key: string, count: number): number {
  if (count <= 1) return 0;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h % count;
}

/**
 * A joke about the first observation the author hasn't heard one about yet.
 * Jokes only ever point at the work on screen.
 */
export function teaseForObservations(
  observations: readonly Observation[],
  alreadyTeased: ReadonlySet<string>,
  variants: (id: TeaseId) => number,
): Tease | null {
  const obs = observations.find((o) => !alreadyTeased.has(o.id));
  if (!obs) return null;
  return {
    id: obs.message,
    variant: pickVariant(obs.id, variants(obs.message)),
    params: obs.params,
    key: obs.id,
  };
}

/** A joke about a long run of undos on the page. */
export function teaseForUndos(streak: number, now: number, variants: (id: TeaseId) => number): Tease | null {
  if (streak < UNDO_STREAK) return null;
  const key = `undo:${Math.floor(now / UNDO_WINDOW_MS)}`;
  return { id: 'undoStreak', variant: pickVariant(key, variants('undoStreak')), params: { n: streak }, key };
}
