import type { Observation } from './types';

/** Consecutive dismissals that send the Tantō into silent standby. */
export const STEALTH_AFTER_DISMISSALS = 3;

export interface CopilotState {
  /** Fingerprints of dismissed observations. */
  dismissed: string[];
  consecutiveDismissals: number;
  /** Stealth Mode: no proactive observations until summoned. */
  silenced: boolean;
}

export const initialCopilotState: CopilotState = { dismissed: [], consecutiveDismissals: 0, silenced: false };

export function dismiss(state: CopilotState, observationId: string): CopilotState {
  const consecutiveDismissals = state.consecutiveDismissals + 1;
  return {
    dismissed: state.dismissed.includes(observationId) ? state.dismissed : [...state.dismissed, observationId],
    consecutiveDismissals,
    silenced: state.silenced || consecutiveDismissals >= STEALTH_AFTER_DISMISSALS,
  };
}

/** The author used an observation (e.g. jumped to it): the streak of rejections ends. */
export function engage(state: CopilotState): CopilotState {
  return state.consecutiveDismissals === 0 ? state : { ...state, consecutiveDismissals: 0 };
}

/** Manually called back from Stealth Mode. */
export function summon(state: CopilotState): CopilotState {
  return { ...state, silenced: false, consecutiveDismissals: 0 };
}

/** Observations to show: none while silenced, never the dismissed ones. */
export function visibleObservations(all: readonly Observation[], state: CopilotState): Observation[] {
  if (state.silenced) return [];
  const dismissed = new Set(state.dismissed);
  return all.filter((o) => !dismissed.has(o.id));
}

/** Keeps only fingerprints still present, so the list doesn't grow forever. */
export function pruneDismissed(state: CopilotState, all: readonly Observation[]): CopilotState {
  const current = new Set(all.map((o) => o.id));
  const dismissed = state.dismissed.filter((id) => current.has(id));
  return dismissed.length === state.dismissed.length ? state : { ...state, dismissed };
}
