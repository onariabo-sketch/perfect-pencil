import type { Observation, Register } from '../../core/copilot/types';
import type { TemplateId } from '../../core/narrative/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { beatName } from '../narrative/beatName';

const number = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

/** Turns an observation into the Tantō's sentence in the chosen register. */
export function formatObservation(obs: Observation, register: Register): string {
  const p = obs.params;
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(p)) values[k] = typeof v === 'number' ? number.format(v) : v;

  if (obs.message === 'flatTension') {
    values.range = p.min === p.max ? `${p.min}` : `${p.min}–${p.max}`;
  }
  if (obs.message === 'missingBeats') {
    const template = p.template as TemplateId;
    values.template = t.narrative.templates[template];
    values.beats = String(p.beats)
      .split(',')
      .map((id) => beatName(template, id))
      .join(', ');
  }
  const messages = obs.message === 'missingBeats' && p.count === 1 ? t.copilot.messages.missingBeat : t.copilot.messages[obs.message];
  return fill(messages[register], values);
}
