/** Replaces {key} placeholders in a translated string. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

const dateFormat = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDateTime(epochMs: number): string {
  return dateFormat.format(new Date(epochMs));
}

const secondsFormat = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

/** Human duration: "42,5 s" or "2 min 05 s". */
export function formatSeconds(total: number): string {
  if (total < 60) return `${secondsFormat.format(total)} s`;
  const rounded = Math.round(total);
  const min = Math.floor(rounded / 60);
  const sec = rounded % 60;
  return `${min} min ${String(sec).padStart(2, '0')} s`;
}
