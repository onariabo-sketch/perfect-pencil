import type { ShotType } from '../storyboard/types';
import { closesNote, opensNote } from './notes';
import type { DialogueLine, ParsedScene, ScriptElement } from './types';

/**
 * Deterministic screenplay parser (no language model).
 *
 * Two layouts are understood:
 * - Classic: lines hard-wrapped around 60 characters, blocks separated by blank
 *   lines. Consecutive lines join into one action or speech.
 * - One paragraph per line (word-processor style): detected when any line is at
 *   least SOFT_WRAP_LINE characters long. Each line is its own beat.
 */
const SOFT_WRAP_LINE = 100;

const HEADING = /^(?:\d+[A-Z]?[.)]?\s+)?(?:INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\/E|INT|EXT)\.?\s+\S/i;
/** "ESCENA 1" / "SCENE 4A" written on its own line. */
const SCENE_LABEL = /^(?:ESCENA|SCENE|ESC\.)\s*\d+[A-Z]?\.?$/i;
const SILENT_MARKER = /^\[\s*(?:PLANO EN SILENCIO|SILENCIO|SILENT(?: SHOT)?|BEAT)\s*\]\s*(.*)$/i;
const INSERT_MARKER = /^(?:\[\s*(?:PLANO CORTE\s*\/\s*INSERTO|INSERTO|INSERT|CUTAWAY)\s*\]|INSERTO:|INSERT:)\s*(.*)$/i;
const TRANSITION =
  /^(?:(?:CORTE|CORTA|FUNDIDO|DISOLVENCIA|CUT|DISSOLVE|SMASH CUT|MATCH CUT)(?: [\p{Lu} ]+)? ?(?:A|TO):|FADE (?:IN|OUT)[.:]?|FADE TO (?:BLACK|WHITE)[.:]?|CUT TO BLACK[.:]?|FUNDIDO (?:A NEGRO|A BLANCO|DE ENTRADA|DE SALIDA)[.:]?)$/u;
/** Transitions that close the script: what follows (until a new heading) is notes. */
const FINAL_TRANSITION = /^(?:FADE (?:OUT|TO BLACK)|CUT TO BLACK|FUNDIDO (?:A NEGRO|DE SALIDA))[.:]?$|^(?:FIN|THE END)\.?$/i;
/** Text after a final transition starts again with a heading or a fade in. */
const RESTART = /^(?:FADE IN|FUNDIDO DE ENTRADA)[.:]?$/i;
const INLINE_DIALOGUE = /^([\p{Lu}][\p{Lu}\p{N} .'’-]{0,30}?)\s*(?:\(([^)]*)\))?\s*:\s+(.+)$/u;
/** "NAME (direction) Speech." on one line, without a colon. */
const CUE_PAREN_SPEECH = /^([\p{Lu}][\p{Lu}\p{N} .'’-]{0,30}?)\s*\(([^)]*)\)\s+(.+)$/u;
const EXTENSION = /\s*\(([^)]*)\)\s*$/;
const PARENTHETICAL = /^\((.*)\)$/;
const CUE_NAME = /^[\p{Lu}\p{N}][\p{Lu}\p{N} .'’&-]*$/u;
const EXTENSION_TEXT = /^(?:V\.?\s?O\.?|O\.?\s?S\.?|O\.?\s?C\.?|OFF|EN OFF|VOZ EN OFF|CONT(?:'D|\.)?)$/i;
/** "1. …", "2) …", "* …", "- …", "• …" */
const LIST_ITEM = /^(?:[*•·-]|\d{1,2}[.)])\s+(.+)$/;
const BLACK_FRAME = /^(?:NEGRO|BLACK|PANTALLA EN NEGRO|BLACK SCREEN)\.?$/i;
/** "FLASH CUT - TRAUMA:" — a block inside the scene with its own shots. */
const SECTION_START = /^([\p{Lu}\p{N}][\p{Lu}\p{N} .'’&\/–-]*?)\s*:$/u;
const SECTION_WORD = /\b(?:FLASH ?CUT|FLASH-?BACK|FLASHFORWARD|MONTAJE|MONTAGE|SECUENCIA|SEQUENCE|SUEÑO|DREAM|INTERCUT)\b/iu;
/** "____", "* * *", "---": a visual divider, not script. */
const DIVIDER = /^(?:[_=~#*-]\s*){3,}$/;
/** Words written before a transition ("LENTO FUNDIDO A NEGRO."). */
const TRANSITION_ADVERB = /^(?:LENTO|LENTA|RÁPIDO|RAPIDO|SUAVE|SLOW|QUICK|LONG)\s+/i;
/** A note in parentheses after a transition. */
const TRAILING_NOTE = /\s*\([^)]*\)\.?$/;
/** Speech opens with a capital, a Spanish opening mark, a quote, a dash or an ellipsis. */
const SPEECH_START = /^(?:[\p{Lu}¿¡«"“'(—–-]|\.{2,}|…)/u;

const SECTION_END =
  /^(?:FIN (?:DEL?|DE LA) (?:FLASH ?CUT|FLASH-?BACK|MONTAJE|SECUENCIA|SUEÑO)|END (?:OF )?(?:FLASH ?CUT|FLASH-?BACK|MONTAGE|SEQUENCE|DREAM)|REGRESO AL PRESENTE|BACK TO (?:THE )?PRESENT)\.?$/iu;

/** Framing written at the start of a line, e.g. "PRIMERÍSIMO PLANO: …". */
const SHOT_PREFIXES: [RegExp, ShotType][] = [
  [/^(?:PRIMER[IÍ]SIMO (?:PRIMER )?PLANO|GRAN PRIMER PLANO|PPP|EXTREME CLOSE[- ]?UP|ECU)\s*[:.–-]\s*/i, 'extremeCloseUp'],
  [/^(?:PRIMER PLANO|CLOSE[- ]?UP|CU)\s*[:.–-]\s*/i, 'closeUp'],
  [/^(?:PLANO MEDIO|PLANO AMERICANO|MEDIUM SHOT|MS)\s*[:.–-]\s*/i, 'medium'],
  [/^(?:GRAN PLANO GENERAL|PLANO GENERAL|PLANO ENTERO|WIDE SHOT|ESTABLISHING SHOT|WS)\s*[:.–-]\s*/i, 'wide'],
  [/^(?:SOBRE EL HOMBRO|OVER THE SHOULDER|OTS)\s*[:.–-]\s*/i, 'overTheShoulder'],
];

/** Words that mark a direction label, never a character name. */
const DIRECTION_WORDS = new Set(
  (
    'FLASH FLASHBACK FLASHFORWARD CUT FIN END MONTAJE MONTAGE ESCENA SCENE VISUALIZACION SOBREIMPRESION ' +
    'SOBREIMPRESIONES SUPERPOSICION TITULO TITULOS TITLE INSERT INSERTO SONIDO SONIDOS SFX FX VFX MUSICA MUSIC ' +
    'NEGRO BLACK CORTE PLANO CAMARA CAMERA POV ANGULO NOTA NOTAS NOTE IDEA OJO CONSIDERACIONES ESTILO ' +
    'DISOLVENCIA FUNDIDO FADE TRANSICION IMAGEN IMAGENES EFECTO EFECTOS INTERCUT SECUENCIA SUEÑO CONTINUA CONTINUOUS'
  ).split(' '),
);

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

function isDirectionLabel(name: string): boolean {
  return fold(name)
    .split(/[\s\-–/]+/)
    .some((word) => DIRECTION_WORDS.has(word.replace(/[^A-ZÑ]/g, '')));
}

/** A character cue: short, all caps, not a sentence, not a direction. */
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
  if (isDirectionLabel(name)) return null;
  return extension ? { character: name, extension } : { character: name };
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');

/** The transition itself, without a leading adverb or a trailing note. */
const transitionCore = (line: string) => line.replace(TRAILING_NOTE, '').replace(TRANSITION_ADVERB, '');

/**
 * "ANA Hola." / "Ana Hola." — a name followed straight by speech. Only for a
 * name that has already spoken, and only when the next word is not shouted
 * ("ANA Y LEO salen." stays action).
 */
function knownSpeech(line: string, speakers: Map<string, string>): { character: string; text: string } | null {
  if (speakers.size === 0) return null;
  const words = line.split(' ');
  for (let n = Math.min(4, words.length - 1); n >= 1; n--) {
    const character = speakers.get(fold(words.slice(0, n).join(' ')));
    if (!character) continue;
    const text = words.slice(n).join(' ');
    const first = (text.split(' ')[0] ?? '').replace(/^[¿¡«"“'(—–-]+/, '');
    const shouted = /\p{L}{1}/u.test(first) && first === first.toLocaleUpperCase('es') && !/^[¿¡]/.test(text);
    return SPEECH_START.test(text) && !shouted ? { character, text: clean(text) } : null;
  }
  return null;
}

/**
 * Speech written on the cue's line: leading "(…)" groups are an extension
 * (V.O., O.S.) or a direction when they don't end a sentence; when the speech
 * itself is wrapped in parentheses, the parentheses are removed.
 */
function inlineSpeech(character: string, labelParen: string | undefined, rest: string): DialogueLine {
  let extension: string | undefined;
  const directions: string[] = [];
  const addParen = (p: string) => {
    const v = clean(p);
    if (!v) return;
    if (!extension && EXTENSION_TEXT.test(v)) extension = v;
    else directions.push(v);
  };
  if (labelParen !== undefined) addParen(labelParen);

  let text = rest.trim();
  for (let m = /^\(([^)]*)\)\s*/.exec(text); m; m = /^\(([^)]*)\)\s*/.exec(text)) {
    const inner = clean(m[1] ?? '');
    const isSpeech = /[.?!…]$/.test(inner) && !EXTENSION_TEXT.test(inner);
    if (isSpeech) break;
    addParen(inner);
    text = text.slice(m[0].length);
  }
  if (/^(?:\([^)]*\)\s*)+$/.test(text)) text = text.replace(/\(([^)]*)\)/g, '$1 ');

  const line: DialogueLine = { character, text: clean(text) };
  if (extension) line.extension = extension;
  if (directions.length > 0) line.parenthetical = directions.join('; ');
  return line;
}

/** Action text, picking up framing written at its start. */
function actionElement(text: string): ScriptElement {
  for (const [prefix, shotType] of SHOT_PREFIXES) {
    const m = prefix.exec(text);
    if (m && text.length > m[0].length) return { kind: 'action', text: text.slice(m[0].length), shotType };
  }
  return { kind: 'action', text };
}

export interface ParseResult {
  scenes: ParsedScene[];
  /** Non-empty lines left out after a final transition (notes, comments). */
  ignoredAfterEnd: number;
  /** The final transition that closed the script, if any. */
  endMarker?: string;
  /** True when the text was read as one paragraph per line. */
  oneParagraphPerLine: boolean;
}

export function parseScreenplay(source: string): ParsedScene[] {
  return parseScreenplayDetailed(source).scenes;
}

export function parseScreenplayDetailed(source: string): ParseResult {
  const lines = source.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim());
  const perLine = lines.some((l) => l.length >= SOFT_WRAP_LINE);
  const scenes: ParsedScene[] = [];
  let scene: ParsedScene | null = null;
  let mainHeading: string | null = null;
  let action: string[] | null = null;
  let dialogue: DialogueLine | null = null;
  let ended = false;
  let endMarker: string | undefined;
  let ignoredAfterEnd = 0;
  /** Folded name → name as written in its cue, for everyone who has spoken. */
  const speakers = new Map<string, string>();
  let inNote = false;

  const startScene = (heading: string | null) => {
    scene = { heading, elements: [] };
    scenes.push(scene);
  };

  const currentScene = (): ParsedScene => {
    if (!scene) startScene(null);
    return scene!;
  };

  const push = (el: ScriptElement) => currentScene().elements.push(el);

  const close = () => {
    if (action && action.length > 0) push(actionElement(clean(action.join(' '))));
    if (dialogue) {
      dialogue.text = clean(dialogue.text);
      if (dialogue.text) {
        push({ kind: 'dialogue', line: dialogue });
        speakers.set(fold(dialogue.character), dialogue.character);
      }
    }
    action = null;
    dialogue = null;
  };

  const nextNonEmpty = (from: number) => lines.slice(from + 1).find((l) => l !== '') ?? '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const next = lines[i + 1] ?? '';

    if (!line || DIVIDER.test(line)) {
      close();
      continue;
    }

    // [NOTA] … [/NOTA]: marked by the writer as not script.
    if (!inNote && opensNote(line)) {
      close();
      inNote = true;
    }
    if (inNote) {
      if (closesNote(line)) inNote = false;
      continue;
    }

    if (ended) {
      if (HEADING.test(line) || RESTART.test(line)) {
        ended = false;
      } else {
        ignoredAfterEnd++;
        continue;
      }
    }

    if (SCENE_LABEL.test(line)) {
      close();
      if (!HEADING.test(nextNonEmpty(i))) {
        mainHeading = clean(line).toLocaleUpperCase('es');
        startScene(mainHeading);
      }
      continue;
    }

    if (HEADING.test(line)) {
      close();
      mainHeading = clean(line).toLocaleUpperCase('es');
      startScene(mainHeading);
      continue;
    }

    const section = SECTION_START.exec(line);
    if (section && SECTION_WORD.test(line)) {
      close();
      startScene(clean(section[1] ?? '').toLocaleUpperCase('es'));
      continue;
    }

    if (SECTION_END.test(line)) {
      close();
      startScene(mainHeading ? `${mainHeading} (CONT.)` : null);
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

    const core = transitionCore(line);
    if (TRANSITION.test(core) || FINAL_TRANSITION.test(core)) {
      close();
      push({ kind: 'transition', text: line });
      if (FINAL_TRANSITION.test(core)) {
        ended = true;
        endMarker = line;
      }
      continue;
    }

    const item = LIST_ITEM.exec(line);
    if (item && !dialogue) {
      close();
      const text = clean(item[1] ?? '');
      push(BLACK_FRAME.test(text) ? { kind: 'silent', text } : actionElement(text));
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
        if (perLine) close();
      }
      continue;
    }

    const inline = INLINE_DIALOGUE.exec(line);
    if (inline && parseCue(inline[1] ?? '')) {
      close();
      const cue = parseCue(inline[1] ?? '')!;
      dialogue = inlineSpeech(cue.character, inline[2], inline[3] ?? '');
      if (cue.extension && !dialogue.extension) dialogue.extension = cue.extension;
      if (perLine) close();
      continue;
    }

    // "MARTÍN (Para sí mismo) Otra vez." — but not "MARTÍN (30s, cansado) está…".
    const cueParen = CUE_PAREN_SPEECH.exec(line);
    if (cueParen && parseCue(cueParen[1] ?? '')) {
      const paren = cueParen[2] ?? '';
      const speech = cueParen[3] ?? '';
      const introducesCharacter = /^\s*\d/.test(paren) || /\baños\b/i.test(paren);
      const looksLikeSpeech = SPEECH_START.test(speech);
      if (!introducesCharacter && looksLikeSpeech) {
        close();
        dialogue = inlineSpeech(cueParen[1]!.trim(), paren, speech);
        if (perLine) close();
        continue;
      }
    }

    // Only at the start of a block: a hard-wrapped action line may begin with a name.
    const known = action ? null : knownSpeech(line, speakers);
    if (known) {
      close();
      dialogue = { character: known.character, text: known.text };
      if (perLine) close();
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
    if (perLine) close();
  }
  close();

  return {
    scenes: scenes.filter((s) => s.elements.length > 0 || s.heading !== null),
    ignoredAfterEnd,
    ...(endMarker ? { endMarker } : {}),
    oneParagraphPerLine: perLine,
  };
}
