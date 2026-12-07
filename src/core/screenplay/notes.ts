/**
 * Note blocks: text the writer marks as "not script" (production comments,
 * reminders) so it never turns into shots or scenes. The markers are plain
 * text, visible and editable in the source:
 *
 *   [NOTA]
 *   Consideraciones para la rotoscopia…
 *   [/NOTA]
 *
 * A single line can also be wrapped: "[NOTA] revisar ritmo [/NOTA]".
 */
export const NOTE_OPEN = '[NOTA]';
export const NOTE_CLOSE = '[/NOTA]';

const OPEN = /^\[\s*(?:NOTA|NOTE)\s*\]/i;
const CLOSE = /\[\s*\/\s*(?:NOTA|NOTE)\s*\]$/i;

export const opensNote = (line: string) => OPEN.test(line.trim());
export const closesNote = (line: string) => CLOSE.test(line.trim());

export interface TextEdit {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

/** Index range [from, to) of the whole lines touched by a selection. */
function lineRange(text: string, start: number, end: number): [number, number] {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
  const nl = text.indexOf('\n', last);
  return [from, nl === -1 ? text.length : nl];
}

/** The note block (open line start, close line end) that contains `pos`, if any. */
function enclosingNote(text: string, pos: number): [number, number] | null {
  const lines = text.split('\n');
  let offset = 0;
  let openAt: number | null = null;
  for (const line of lines) {
    const end = offset + line.length;
    if (openAt === null && opensNote(line)) openAt = offset;
    if (openAt !== null && closesNote(line)) {
      if (pos >= openAt && pos <= end) return [openAt, end];
      openAt = null;
    }
    offset = end + 1;
  }
  return null;
}

/**
 * Marks the selected lines as a note, or removes the markers when the
 * selection is already inside a note. Running it twice restores the text.
 */
export function toggleNote(text: string, selectionStart: number, selectionEnd: number): TextEdit {
  const existing = enclosingNote(text, selectionStart);
  if (existing) {
    const [from, to] = existing;
    const lines = text.slice(from, to).split('\n');
    const last = lines.length - 1;
    lines[0] = (lines[0] ?? '').trim().replace(OPEN, '').trim();
    lines[last] = (lines[last] ?? '').trim().replace(CLOSE, '').trim();
    // Marker-only lines disappear; text written next to a marker stays.
    const inner = lines.filter((line, i) => line !== '' || (i !== 0 && i !== last)).join('\n');
    const next = text.slice(0, from) + inner + text.slice(to);
    return { text: next, selectionStart: from, selectionEnd: from + inner.length };
  }

  const [from, to] = lineRange(text, selectionStart, selectionEnd);
  const inner = text.slice(from, to);
  const wrapped = `${NOTE_OPEN}\n${inner}\n${NOTE_CLOSE}`;
  return {
    text: text.slice(0, from) + wrapped + text.slice(to),
    selectionStart: from,
    selectionEnd: from + wrapped.length,
  };
}

/** The text without its note blocks (for the "split by paragraphs" paths). */
export function stripNotes(text: string): string {
  const out: string[] = [];
  let inNote = false;
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (!inNote && opensNote(line)) inNote = true;
    if (inNote) {
      if (closesNote(line)) inNote = false;
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}
