import { useEffect, useMemo, useState } from 'react';
import { reviewScope } from '../../core/copilot/review';
import { rulesCopilot } from '../../core/copilot/rulesCopilot';
import {
  dismiss as dismissState,
  engage as engageState,
  initialCopilotState,
  mute as muteState,
  pruneDismissed,
  summon as summonState,
  unmute as unmuteState,
  visibleObservations,
  type CopilotState,
} from '../../core/copilot/stealth';
import type { CopilotProvider, Observation, RuleId } from '../../core/copilot/types';
import type { Narrative } from '../../core/narrative/types';
import type { Project } from '../../core/project';
import type { Storyboard } from '../../core/storyboard/types';
import { projectRepo } from '../../storage/projects';
import { useAutosave } from '../vault/useAutosave';

const ANALYZE_DELAY_MS = 400;

interface Input {
  project: Project;
  storyboard: Storyboard | undefined;
  narrative: Narrative | undefined;
  provider?: CopilotProvider;
}

/** Tantō observations for the open project, with dismissals and Stealth Mode. */
export function useCopilot({ project, storyboard, narrative, provider = rulesCopilot }: Input) {
  const { value: state, setValue: setState } = useAutosave<CopilotState>(
    `copilot:${project.id}`,
    initialCopilotState,
    () => projectRepo.getCopilotState(project.id),
    (s) => projectRepo.saveCopilotState(project.id, s),
  );
  const [observations, setObservations] = useState<Observation[]>([]);
  /** Input of the last finished review; while it differs from the current one, the Tantō is reviewing. */
  const [reviewedInput, setReviewedInput] = useState<{ storyboard?: Storyboard; narrative?: Narrative } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      const done = (obs: Observation[]) => {
        if (cancelled) return;
        setObservations(obs);
        setReviewedInput({ storyboard, narrative });
      };
      provider
        .analyze({ discipline: project.discipline, storyboard, narrative })
        .then(done)
        .catch(() => done([]));
    }, ANALYZE_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [provider, project.discipline, storyboard, narrative]);

  const visible = useMemo(() => visibleObservations(observations, state), [observations, state]);

  return {
    observations: visible,
    silenced: state.silenced,
    hasWork: storyboard !== undefined || narrative !== undefined,
    /** The work changed and the new review hasn't finished yet. */
    reviewing: reviewedInput?.storyboard !== storyboard || reviewedInput?.narrative !== narrative,
    /** What the last finished review looked at. */
    scope: reviewScope(reviewedInput?.narrative, reviewedInput?.storyboard),
    dismiss: (obs: Observation) => setState(dismissState(pruneDismissed(state, observations), obs.id, obs.rule)),
    /** The author acted on an observation (or on none, when no rule is given). */
    engage: (rule?: RuleId) => {
      const next = engageState(state, rule);
      if (next !== state) setState(next);
    },
    /** Kinds of observation hidden in this project. */
    muted: state.muted ?? [],
    mute: (rule: RuleId) => setState(muteState(state, rule)),
    unmute: (rule: RuleId) => setState(unmuteState(state, rule)),
    summon: () => setState(summonState(state)),
  };
}

export type CopilotHandle = ReturnType<typeof useCopilot>;
