import { describe, expect, it } from 'vitest';
import { CLEAN_SCRIPT, MESSY_SCRIPT, NODES_SCRIPT } from './fixtures';
import { parseScreenplay, parseScreenplayDetailed } from './parser';

describe('parseScreenplay — clean script', () => {
  const scenes = parseScreenplay(CLEAN_SCRIPT);

  it('finds both scenes with their headings', () => {
    expect(scenes.map((s) => s.heading)).toEqual([
      'INT. ESTACIÓN DE METRO - NOCHE',
      'EXT. AZOTEA - AMANECER',
    ]);
  });

  it('reads actions, dialogue, extensions, parentheticals and transitions', () => {
    expect(scenes[0]?.elements).toEqual([
      { kind: 'action', text: 'Un tren se detiene. Las puertas se abren con un silbido.' },
      { kind: 'action', text: 'MARA baja sola, con una carpeta de dibujos bajo el brazo.' },
      { kind: 'dialogue', line: { character: 'MARA', text: '¿Hay alguien?' } },
      {
        kind: 'dialogue',
        line: { character: 'GUARDIA', extension: 'O.S.', text: 'La última salida cerró hace diez minutos.' },
      },
      {
        kind: 'dialogue',
        line: { character: 'MARA', parenthetical: 'sin voltear', text: 'Entonces esperaré el primero de la mañana.' },
      },
      { kind: 'transition', text: 'CORTE A:' },
    ]);
    expect(scenes[1]?.elements).toEqual([
      { kind: 'action', text: 'Mara abre la carpeta. El viento levanta una hoja.' },
    ]);
  });
});

describe('parseScreenplay — messy notes', () => {
  const scenes = parseScreenplay(MESSY_SCRIPT);

  it('keeps text before the first heading in an untitled scene', () => {
    expect(scenes[0]?.heading).toBeNull();
    expect(scenes[0]?.elements).toEqual([
      { kind: 'action', text: 'idea: la hermana mayor esconde el cuaderno ojo con el ritmo del final' },
    ]);
  });

  it('accepts lowercase headings and normalizes them', () => {
    expect(scenes.map((s) => s.heading)).toEqual([null, 'INT. COCINA - DÍA', 'EXT. PATIO – CONTINUO']);
  });

  it('separates cues and inline dialogue without blank lines', () => {
    expect(scenes[1]?.elements).toEqual([
      { kind: 'action', text: 'TOMÁS revuelve una olla sin mirarla.' },
      { kind: 'dialogue', line: { character: 'NINA', text: '¿Dónde está?' } },
      { kind: 'dialogue', line: { character: 'TOMÁS', text: 'No sé de qué hablas.' } },
      { kind: 'dialogue', line: { character: 'NINA', extension: 'V.O.', text: 'Siempre supe que mentías mal.' } },
    ]);
    expect(scenes[2]?.elements).toEqual([{ kind: 'action', text: 'Nina cruza el patio corriendo.' }]);
  });
});

describe('parseScreenplay — native nodes', () => {
  const [scene] = parseScreenplay(NODES_SCRIPT);

  it('accepts numbered headings', () => {
    expect(scene?.heading).toBe('1. INT. TALLER DE ANIMACIÓN - NOCHE');
  });

  it('reads silent and insert markers and long dialogue', () => {
    expect(scene?.elements.map((e) => e.kind)).toEqual([
      'action',
      'silent',
      'insert',
      'dialogue',
      'dialogue',
      'dialogue',
    ]);
    expect(scene?.elements[2]).toEqual({ kind: 'insert', text: 'La goma de borrar, gastada hasta la mitad.' });
    expect(scene?.elements[4]).toEqual({
      kind: 'dialogue',
      line: { character: 'DIEGO', parenthetical: 'susurra', text: 'Entonces bórralo todo.' },
    });
  });
});

describe('parseScreenplay — edge cases', () => {
  it('returns no scenes for empty text', () => {
    expect(parseScreenplay('  \n\n ')).toEqual([]);
  });

  it('does not take a shouted action sentence as a character cue', () => {
    const [scene] = parseScreenplay('INT. CASA - DÍA\n\nTODO SE APAGA.\nSilencio total.');
    expect(scene?.elements).toEqual([{ kind: 'action', text: 'TODO SE APAGA. Silencio total.' }]);
  });
});

describe('parseScreenplay — written directions', () => {
  it('reads framing written at the start of an action and list items as separate beats', () => {
    const [scene] = parseScreenplay('INT. CASA - DÍA\n\nPRIMER PLANO: Ana sonríe.\n\n1. NEGRO.\n2. Se abre la puerta.\n* Un perro ladra.');
    expect(scene?.elements).toEqual([
      { kind: 'action', text: 'Ana sonríe.', shotType: 'closeUp' },
      { kind: 'silent', text: 'NEGRO.' },
      { kind: 'action', text: 'Se abre la puerta.' },
      { kind: 'action', text: 'Un perro ladra.' },
    ]);
  });

  it('tells a character introduction from a line of speech', () => {
    const [scene] = parseScreenplay('INT. CASA - DÍA\n\nANA (40 años, cansada) entra.\n\nANA (susurra) ¿Hay alguien?');
    expect(scene?.elements).toEqual([
      { kind: 'action', text: 'ANA (40 años, cansada) entra.' },
      { kind: 'dialogue', line: { character: 'ANA', parenthetical: 'susurra', text: '¿Hay alguien?' } },
    ]);
  });

  it('groups a flashback and returns to the scene afterwards', () => {
    const scenes = parseScreenplay('EXT. PATIO - NOCHE\n\nLeo mira el cielo.\n\nFLASHBACK:\n\nLeo niño corre.\n\nFIN DEL FLASHBACK\n\nLeo cierra los ojos.');
    expect(scenes.map((s) => s.heading)).toEqual(['EXT. PATIO - NOCHE', 'FLASHBACK', 'EXT. PATIO - NOCHE (CONT.)']);
  });

  it('ignores notes after a final transition until a new heading', () => {
    const r = parseScreenplayDetailed('INT. A - DÍA\n\nAna sale.\n\nFADE OUT.\n\nNota: revisar ritmo.\n\nINT. B - DÍA\n\nLeo entra.');
    expect(r.scenes.map((s) => s.heading)).toEqual(['INT. A - DÍA', 'INT. B - DÍA']);
    expect(r.ignoredAfterEnd).toBe(1);
    expect(r.endMarker).toBe('FADE OUT.');
  });
});
