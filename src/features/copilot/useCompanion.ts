import { useEffect, useRef, useState } from 'react';
import {
  FIRST_TEASE_AFTER_MS,
  PLEASED_MS,
  TEASE_COOLDOWN_MS,
  TEASE_VISIBLE_MS,
  THINKING_MIN_MS,
  canTease,
  moodFor,
  pruneUndos,
  solvedOne,
  teaseForObservations,
  teaseForUndos,
  undoStreak,
  type Mood,
  type Tease,
  type TeaseId,
} from '../../core/copilot/companion';
import type { Observation, Register } from '../../core/copilot/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { onActivity } from '../studio/activity';

/** How often the companion looks again for a joke when nothing else happens. */
const CHECK_EVERY_MS = 15_000;

const variants = (id: TeaseId) => t.copilot.companion.teases[id].length;

export function formatTease(tease: Tease): string {
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(tease.params)) values[k] = String(v);
  const lines = t.copilot.companion.teases[tease.id];
  return fill(lines[tease.variant] ?? lines[0] ?? '', values);
}

interface Input {
  enabled: boolean;
  register: Register;
  silenced: boolean;
  observations: readonly Observation[];
  /** Tantō is reviewing the latest change. */
  reviewing?: boolean;
}

/** Mood and occasional joke of Tantō's companion. Session-only; nothing is saved. */
export function useCompanion({ enabled, register, silenced, observations, reviewing = false }: Input) {
  const [now, setNow] = useState(() => Date.now());
  const [pleasedUntil, setPleasedUntil] = useState(0);
  const [thinkingUntil, setThinkingUntil] = useState(0);
  const [tease, setTease] = useState<Tease | null>(null);
  const lastTeaseAt = useRef<number>(Date.now() - TEASE_COOLDOWN_MS + FIRST_TEASE_AFTER_MS);
  const lastStrokeAt = useRef<number | null>(null);
  const undos = useRef<number[]>([]);
  const teased = useRef(new Set<string>());
  const previousCount = useRef(observations.length);

  const gate = (at: number) =>
    canTease({
      companion: enabled,
      register,
      silenced,
      lastTeaseAt: lastTeaseAt.current,
      lastStrokeAt: lastStrokeAt.current,
      now: at,
    });

  const show = (next: Tease | null, at: number) => {
    if (!next) return;
    teased.current.add(next.key);
    lastTeaseAt.current = at;
    setTease(next);
  };

  // A fix the author made: a short pleased face with the prism glint.
  useEffect(() => {
    const count = observations.length;
    if (enabled && solvedOne(previousCount.current, count)) {
      const until = Date.now() + PLEASED_MS;
      setPleasedUntil(until);
      const timer = setTimeout(() => setNow(Date.now()), PLEASED_MS + 50);
      previousCount.current = count;
      return () => clearTimeout(timer);
    }
    previousCount.current = count;
    return undefined;
  }, [observations.length, enabled]);

  // While Tantō reviews: the thinking face, held long enough to be seen.
  useEffect(() => {
    if (enabled && reviewing) setThinkingUntil(Date.now() + THINKING_MIN_MS);
  }, [enabled, reviewing]);

  useEffect(() => {
    const wait = thinkingUntil - Date.now();
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setNow(Date.now()), wait + 50);
    return () => clearTimeout(timer);
  }, [thinkingUntil]);

  // Studio routine: strokes mark flow; a long run of undos may earn a joke.
  useEffect(() => {
    if (!enabled) return undefined;
    return onActivity((kind, at) => {
      if (kind === 'stroke') {
        lastStrokeAt.current = at;
        return;
      }
      undos.current = [...pruneUndos(undos.current, at), at];
      if (!gate(at)) return;
      const next = teaseForUndos(undoStreak(undos.current, at), at, variants);
      if (next && !teased.current.has(next.key)) {
        undos.current = [];
        show(next, at);
      }
    });
  });

  // Every so often, and whenever the observations change, maybe one joke about the work.
  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(() => setNow(Date.now()), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [enabled]);

  useEffect(() => {
    if (tease || !gate(now)) return;
    show(teaseForObservations(observations, teased.current, variants), now);
  }, [now, observations, enabled, register, silenced]);

  // A joke leaves on its own, and right away if a joke is no longer allowed.
  useEffect(() => {
    if (!tease) return undefined;
    if (!enabled || register !== 'informal' || silenced) {
      setTease(null);
      return undefined;
    }
    const timer = setTimeout(() => setTease(null), TEASE_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [tease, enabled, register, silenced]);

  const mood: Mood = moodFor({
    silenced,
    visibleCount: observations.length,
    teasing: tease !== null,
    pleasedUntil,
    now: Date.now(),
    thinking: reviewing || Date.now() < thinkingUntil,
  });

  return { mood, tease: tease ? formatTease(tease) : null, hideTease: () => setTease(null) };
}
