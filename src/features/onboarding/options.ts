import type { Observation } from '../../core/copilot/types';
import { CANVAS_SHARE } from '../../core/layout';
import type { Answers, QuestionId } from '../../core/onboarding/profile';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { formatObservation } from '../copilot/formatObservation';

const EXAMPLE: Observation = {
  id: 'example',
  rule: 'flatTension',
  message: 'flatTension',
  targetIds: [],
  params: { from: 3, to: 5, min: 5, max: 6 },
};

export interface OptionText {
  label: string;
  hint?: string;
}

/** Label (and optional explanation) of one answer, for questions and the profile. */
export function optionText<Q extends QuestionId>(question: Q, value: Answers[Q]): OptionText {
  const o = t.onboarding;
  switch (question) {
    case 'discipline': {
      const d = value as Answers['discipline'];
      return { label: t.disciplines[d], hint: o.disciplineHints[d] };
    }
    case 'hardware': {
      const m = value as Answers['hardware'];
      return { label: t.layout.modes[m], hint: fill(o.hardwareHints[m], { n: String(CANVAS_SHARE[m]) }) };
    }
    case 'experience':
      return { label: o.experience[value as Answers['experience']] };
    case 'register': {
      const r = value as Answers['register'];
      return { label: t.copilot.registers[r], hint: fill(o.registerExample, { text: formatObservation(EXAMPLE, r) }) };
    }
    case 'dialect':
      return { label: o.dialects[value as Answers['dialect']] };
    default:
      return { label: value ? o.companion.yes : o.companion.no };
  }
}

/** Stable string key for an option value (booleans included). */
export const optionKey = (value: unknown): string => String(value);
