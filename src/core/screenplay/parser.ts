import type { DialogueLine, ParsedScene, ScriptElement } from './types';

/**
 * Deterministic screenplay parser (no language model).
 * Recognizes scene headings, character cues, dialogue, parentheticals, actions,
 * transitions and the native [PLANO EN SILENCIO] / [INSERTO] markers.
 * Tolerates messy input: lowercase headings, missing blank lines,
 * "NAME: line" dialogue and text before the first heading.
 */

const HEADING = /^(?:\d+[A-Z]?[.)]?\s+)?(?:INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\/E|INT|EXT)\.?\s+\S/i;
const SILENT_MARKER = /^\[\s*(?:PLANO EN SILENCIO|SILENCIO|SILENT(?: SHOT)?|BEAT)\s*\]\s*(.*)$/i;
const INSERT_MARKER = /^(?:\[\s*(?:PLANO CORTE\s*\/\s*INSERTO|INSERTO|INSERT|CUTAWAY)\s*\]|INSERTO:|INSERT:)\s*(.*)$/i;
const TRANSITION =
  /^(?:(?:CORTE|CORTA|FUNDIDO|DISOLVENCIA|CUT|DISSOLVE|SMASH CUT|MATCH CUT)(?: [\p{Lu} ]+)? ?(?:A|TO):|FADE (?:IN|OUT)[.:]?|FUNDIDO (?:A NEGRO|DE ENTRADA|DE SALIDA)[.:]?)$/u;
const INLINE_DIALOGUE = /^([\p{Lu}][\p{Lu}\p{N} .'’-]{0,30}?)\s*(?:\(([^)]*)\))?\s*:\s+(.+)$/u;
const EXTENSION = /\s*\(([^)]*)\)\s*$/;
const PARENTHETICAL = /^\((.*)\)$/;
const CUE_NAME = /^[\p{Lu}\p{N}][\p{Lu}\p{N} .'’&-]*$/u;

/** A character cue: short, all caps, not a sentence. Returns name and extension. */
function parseCue(line: string): { character: string; extension?: string } | null {
  let name = line.trim();
  let extension: string | undefined;
  const ext = EXTENSION.exec(name);
  if (ext) {
    extension = ext[1]?.trim();
    name = name.slice(0, ext.index).trim();
  }
  if (!name || name.length > 40) return null;
  if (!CUE_NAME.test(name) || !/\p{Lu}/u.test(name)) return null;
  if (/[.!?…]$/.test(name) && !/^[\p{Lu}]\.?$/u.test(name)) return null;
  if (name.split(/\s+/).length > 4) return null;
  return extension ? { character: name, extension } : { character: name };
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');

export function parseScreenplay(source: string): ParsedScene[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim());
  const scenes: ParsedScene[] = [];
  let scene: ParsedScene | null = null;
  let action: string[] | null = null;
  let dialogue: DialogueLine | null = null;

  const currentScene = (): ParsedScene => {
    if (!scene) {
      scene = { heading: null, elements: [] };
      scenes.push(scene);
    }
    return scene;
  };

  const push = (el: ScriptElement) => currentScene().elements.push(el);

  const close = () => {
    if (action && action.length > 0) push({ kind: 'action', text: clean(action.join(' ')) });
    if (dialogue) {
      dialogue.text = clean(dialogue.text);
      if (dialogue.text) push({ kind: 'dialogue', line: dialogue });
    }
    action = null;
    dialogue = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const next = lines[i + 1] ?? '';

    if (!line) {
      close();
      continue;
    }

    if (HEADING.test(line)) {
      close();
      scene = { heading: clean(line).toLocaleUpperCase('es'), elements: [] };
      scenes.push(scene);
      continue;
    }

    const silent = SILENT_MARKER.exec(line);
    if (silent) {
      close();
      push({ kind: 'silent', text: clean(silent[1] ?? '') });
      continue;
    }

    const insert = INSERT_MARKER.exec(line);
    if (insert) {
      close();
      push({ kind: 'insert', text: clean(insert[1] ?? '') });
      continue;
    }

    if (TRANSITION.test(line)) {
      close();
      push({ kind: 'transition', text: line });
      continue;
    }

    // Without blank lines, a new cue or "NAME: line" ends the current speech.
    const speechStarted = dialogue !== null && (dialogue as DialogueLine).text.trim() !== '';
    const startsSpeech =
      (INLINE_DIALOGUE.test(line) && parseCue(INLINE_DIALOGUE.exec(line)?.[1] ?? '') !== null) ||
      (next !== '' && parseCue(line) !== null);
    if (speechStarted && startsSpeech) close();

    if (dialogue) {
      const paren = PARENTHETICAL.exec(line);
      if (paren && !dialogue.text) {
        dialogue.parenthetical = clean(paren[1] ?? '');
      } else {
        dialogue.text += ` ${line}`;
      }
      continue;
    }

    const inline = INLINE_DIALOGUE.exec(line);
    if (inline && parseCue(inline[1] ?? '')) {
      close();
      const cue = parseCue(inline[1] ?? '')!;
      dialogue = { ...cue, text: inline[3] ?? '' };
      if (inline[2]) dialogue.extension = clean(inline[2]);
      continue;
    }

    const cue = next ? parseCue(line) : null;
    if (cue) {
      close();
      dialogue = { ...cue, text: '' };
      continue;
    }

    if (!action) action = [];
    action.push(line);
  }
  close();

  return scenes;
}
