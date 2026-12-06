import type { TemplateId } from '../../core/narrative/types';
import { t } from '../../i18n';

export function beatName(templateId: TemplateId, beatId: string): string {
  const names = t.narrative.beats[templateId] as Record<string, string>;
  return names[beatId] ?? beatId;
}
