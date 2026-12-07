import { describe, expect, it } from 'vitest';
import { FOUNDER_SCENE_2 } from './fixtures';
import { parseScreenplayDetailed } from './parser';
import type { ScriptElement } from './types';

const result = parseScreenplayDetailed(FOUNDER_SCENE_2);
const [scene] = result.scenes;
const els = scene?.elements ?? [];
const starts = (list: ScriptElement[]) =>
  list.map((e) => `${e.kind}:${(e.kind === 'dialogue' ? e.line.character : e.text).slice(0, 20)}`);
const dialogueAt = (i: number) => {
  const el = els[i];
  if (el?.kind !== 'dialogue') throw new Error(`element ${i} is ${el?.kind}`);
  return el.line;
};

describe('founder scene 2 (session dialogue, one paragraph per line)', () => {
  it('reads one scene under its heading', () => {
    expect(result.scenes.map((s) => s.heading)).toEqual(['INT. CONSULTORIO DEL TERAPEUTA - DÍA']);
  });

  it('separates every beat, speech and transition', () => {
    expect(starts(els)).toEqual([
      'action:Un espacio austero, ',
      'action:TERAPEUTA (50s, impe',
      'action:Frente a él, PACIENT',
      'dialogue:TERAPEUTA',
      'dialogue:PACIENTE',
      'action:Un nudo parece forma',
      'dialogue:TERAPEUTA',
      'dialogue:PACIENTE',
      'action:El terapeuta asiente',
      'dialogue:TERAPEUTA',
      'dialogue:TERAPEUTA',
      'action:Paciente baja la mir',
      'dialogue:PACIENTE',
      'dialogue:TERAPEUTA',
      'action:La incipiente luz en',
      'dialogue:TERAPEUTA',
      'dialogue:PACIENTE',
      'dialogue:TERAPEUTA',
      'action:Paciente ya no lo mi',
      'dialogue:TERAPEUTA',
      'action:La voz del terapeuta',
      'action:La cámara se CENTRA ',
      'action:SONIDO: La voz de TE',
      'action:Simultáneamente, un ',
      'action:La imagen de PACIENT',
      'transition:LENTO FUNDIDO A NEGR',
    ]);
  });

  it('reads a name followed straight by speech once that name has spoken', () => {
    expect(dialogueAt(9)).toEqual({
      character: 'TERAPEUTA',
      text: 'Comportamientos de evasión o búsqueda de sensaciones intensas. También documentado.',
    });
    expect(dialogueAt(12).character).toBe('PACIENTE');
    expect(dialogueAt(12).text.startsWith('Sí. El sueño... se repite.')).toBe(true);
  });

  it('keeps speech that starts with an ellipsis', () => {
    expect(dialogueAt(17).parenthetical).toBe('Continúa, implacable en su profesionalismo');
    expect(dialogueAt(17).text.startsWith('...son, desde una perspectiva clínica')).toBe(true);
  });

  it('keeps the extension and the three-line cue', () => {
    expect(dialogueAt(15).extension).toBe('CONT.');
    expect(dialogueAt(10).parenthetical).toMatch(/^Cambiando ligeramente de táctica/);
    expect(dialogueAt(10).text).toMatch(/^¿Y los sueños, Paciente\?/);
  });

  it('ends on the slow fade and skips the divider line without counting it as notes', () => {
    expect(result.endMarker).toMatch(/^LENTO FUNDIDO A NEGRO\./);
    expect(result.ignoredAfterEnd).toBe(0);
  });
});

describe('name followed by speech, without false positives', () => {
  const parse = (body: string) => parseScreenplayDetailed(`INT. CASA - DÍA\n\n${body}`).scenes[0]?.elements;

  it('needs the name to have spoken before', () => {
    expect(parse('ANA Hola.')).toEqual([{ kind: 'action', text: 'ANA Hola.' }]);
  });

  it('leaves action that starts with a known name as action', () => {
    expect(parse('ANA: Hola.\n\nAna camina.\n\nANA Y LEO salen.')).toEqual([
      { kind: 'dialogue', line: { character: 'ANA', text: 'Hola.' } },
      { kind: 'action', text: 'Ana camina.' },
      { kind: 'action', text: 'ANA Y LEO salen.' },
    ]);
  });

  it('does not break a hard-wrapped action line that starts with the name', () => {
    expect(parse('ANA: Hola.\n\nLeo le pasa el libro a\nAna Lee la portada.')).toEqual([
      { kind: 'dialogue', line: { character: 'ANA', text: 'Hola.' } },
      { kind: 'action', text: 'Leo le pasa el libro a Ana Lee la portada.' },
    ]);
  });
});
