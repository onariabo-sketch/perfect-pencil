import { newId } from '../id';
import type { DialogueLine, ParsedScene, ScriptElement } from '../screenplay/types';
import { INSERT_SECONDS, SILENT_SECONDS, actionSeconds, dialogueSeconds } from './timing';
import type { Shot, ShotKind, ShotType, Storyboard } from './types';

const INTENSE_DIRECTION = /susurr|llor|grit|solloz|gime|tiembl|whisper|cry|scream|shout/i;

/** A highly charged line asks for an extreme close-up. */
export function isIntense(line: DialogueLine): boolean {
  return /[!¡]|\?!/.test(line.text) || INTENSE_DIRECTION.test(line.parenthetical ?? '');
}

function suggestType(kind: ShotKind, index: number, line: DialogueLine | undefined, prev: Shot | undefined): ShotType {
  if (index === 0) return 'wide'; // establish the place
  switch (kind) {
    case 'action':
      return 'medium';
    case 'silent':
      return 'closeUp';
    case 'insert':
      return 'extremeCloseUp';
    case 'dialogue': {
      if (line && isIntense(line)) return 'extremeCloseUp';
      const prevSpeaker = prev?.kind === 'dialogue' ? prev.lines[prev.lines.length - 1]?.character : undefined;
      if (prevSpeaker && line && prevSpeaker !== line.character) return 'overTheShoulder';
      return 'closeUp';
    }
  }
}

function shotFrom(el: ScriptElement): Omit<Shot, 'shotType'> | null {
  const base = { id: newId(), camera: 'static' as const };
  switch (el.kind) {
    case 'action':
      return { ...base, kind: 'action', text: el.text, lines: [], duration: actionSeconds(el.text) };
    case 'dialogue':
      return { ...base, kind: 'dialogue', text: '', lines: [el.line], duration: dialogueSeconds([el.line]) };
    case 'silent':
      return { ...base, kind: 'silent', text: el.text, lines: [], duration: SILENT_SECONDS };
    case 'insert':
      return { ...base, kind: 'insert', text: el.text, lines: [], duration: INSERT_SECONDS };
    case 'transition':
      return null; // transitions are editing notes, not shots
  }
}

/** Turns a parsed screenplay into editable shot cards with suggested framing. */
export function generateStoryboard(scenes: readonly ParsedScene[]): Storyboard {
  return {
    scenes: scenes.map((scene) => {
      const shots: Shot[] = [];
      for (const el of scene.elements) {
        const partial = shotFrom(el);
        if (!partial) continue;
        const line = el.kind === 'dialogue' ? el.line : undefined;
        const written = el.kind === 'action' ? el.shotType : undefined;
        shots.push({
          ...partial,
          shotType: written ?? suggestType(partial.kind, shots.length, line, shots[shots.length - 1]),
        });
      }
      return { id: newId(), heading: scene.heading, shots };
    }),
  };
}

/** A new native node (silent beat or insert) with default timing. */
export function createNode(kind: 'silent' | 'insert'): Shot {
  return {
    id: newId(),
    kind,
    shotType: kind === 'silent' ? 'closeUp' : 'extremeCloseUp',
    camera: 'static',
    duration: kind === 'silent' ? SILENT_SECONDS : INSERT_SECONDS,
    text: '',
    lines: [],
  };
}
