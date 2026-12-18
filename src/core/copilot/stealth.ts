import type { Observation, RuleId } from './types';

/** Consecutive dismissals that send the Tantō into silent standby. */
export const STEALTH_AFTER_DISMISSALS = 3;

export interface CopilotState {
  /** Fingerprints of dismissed observations. */
  dismissed: string[];
  consecutiveDismissals: number;
  /** Stealth Mode: no proactive observations until summoned. */
  silenced: boolean;
  /** Kinds of observation the author asked not to hear about in this project (optional: older saves lack it). */
  muted?: RuleId[];
  /** How the author answered each kind of observation: jumped to it, or dismissed it. */
  usage?: Partial<Record<RuleId, RuleUsage>>;
}

export interface RuleUsage {
  used: number;
  dismissed: number;
}

export const initialCopilotState: CopilotState = { dismissed: [], consecutiveDismissals: 0, silenced: false };

export function dismiss(state: CopilotState, observationId: string, rule?: RuleId): CopilotState {
  const consecutiveDismissals = state.consecutiveDismissals + 1;
  return {
    ...state,
    ...(rule ? { usage: bump(state.usage, rule, 'dismissed') } : {}),
    dismissed: state.dismissed.includes(observationId) ? state.dismissed : [...state.dismissed, observationId],
    consecutiveDismissals,
    silenced: state.silenced || consecutiveDismissals >= STEALTH_AFTER_DISMISSALS,
  };
}

/** The author used an observation (e.g. jumped to it): the streak of rejections ends. */
export function engage(state: CopilotState, rule?: RuleId): CopilotState {
  if (rule) return { ...state, consecutiveDismissals: 0, usage: bump(state.usage, rule, 'used') };
  return state.consecutiveDismissals === 0 ? state : { ...state, consecutiveDismissals: 0 };
}

function bump(usage: CopilotState['usage'], rule: RuleId, field: keyof RuleUsage): Partial<Record<RuleId, RuleUsage>> {
  const current = usage?.[rule] ?? { used: 0, dismissed: 0 };
  return { ...usage, [rule]: { ...current, [field]: current[field] + 1 } };
}

/**
 * "Don't tell me about this here": hides one kind of observation in this
 * project only. It is a choice, not a rejection, so the streak that leads to
 * Stealth Mode doesn't grow.
 */
export function mute(state: CopilotState, rule: RuleId): CopilotState {
  const muted = state.muted ?? [];
  return muted.includes(rule) ? state : { ...state, muted: [...muted, rule] };
}

export function unmute(state: CopilotState, rule: RuleId): CopilotState {
  const muted = (state.muted ?? []).filter((r) => r !== rule);
  return { ...state, muted };
}

/** Most important first: a missing arc piece outweighs a flat stretch, a long dialogue or an absent character. */
export const RULE_WEIGHT: Record<RuleId, number> = {
  missingBeats: 4,
  flatTension: 3,
  dialogueOverflow: 2,
  characterGap: 1,
};

/** How far the author's answers can move a kind of observation: at most one place up or down. */
const MAX_USAGE_SHIFT = 1.5;

/** Importance, nudged by use: kinds the author acts on rise, kinds they keep dismissing sink. */
export function ruleScore(rule: RuleId, usage: CopilotState['usage']): number {
  const u = usage?.[rule];
  const shift = u ? Math.max(-MAX_USAGE_SHIFT, Math.min(MAX_USAGE_SHIFT, (u.used - u.dismissed) / 2)) : 0;
  return RULE_WEIGHT[rule] + shift;
}

/** Observations in the order to show them; ties keep the rules' order. */
export function orderObservations(all: readonly Observation[], state: CopilotState): Observation[] {
  return all
    .map((o, i) => ({ o, i, score: ruleScore(o.rule, state.usage) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.o);
}

/** Manually called back from Stealth Mode. */
export function summon(state: CopilotState): CopilotState {
  return { ...state, silenced: false, consecutiveDismissals: 0 };
}

/** Observations to show: none while silenced, never the dismissed or muted ones, most important first. */
export function visibleObservations(all: readonly Observation[], state: CopilotState): Observation[] {
  if (state.silenced) return [];
  const dismissed = new Set(state.dismissed);
  const muted = new Set(state.muted ?? []);
  return orderObservations(
    all.filter((o) => !dismissed.has(o.id) && !muted.has(o.rule)),
    state,
  );
}

/** Keeps only fingerprints still present, so the list doesn't grow forever. */
export function pruneDismissed(state: CopilotState, all: readonly Observation[]): CopilotState {
  const current = new Set(all.map((o) => o.id));
  const dismissed = state.dismissed.filter((id) => current.has(id));
  return dismissed.length === state.dismissed.length ? state : { ...state, dismissed };
}
