import { describe, expect, it } from 'vitest';
import { generateStoryboard } from '../storyboard/generate';
import { FOUNDER_SCENE } from './fixtures';
import { parseScreenplayDetailed } from './parser';
import type { ScriptElement } from './types';

const result = parseScreenplayDetailed(FOUNDER_SCENE);
const [main, flash, cont] = result.scenes;
const action = (text: string): ScriptElement => ({ kind: 'action', text });
const starts = (els: ScriptElement[] | undefined) =>
  (els ?? []).map((e) => `${e.kind}:${(e.kind === 'dialogue' ? e.line.character : e.text).slice(0, 24)}`);

describe('founder scene (one paragraph per line, no blank lines)', () => {
  it('uses the heading and drops the "ESCENA 1" label', () => {
    expect(result.scenes.map((s) => s.heading)).toEqual([
      'INT. HABITACIÓN DE MARTÍN - NOCHE (MADRUGADA)',
      'FLASH CUT - TRAUMA',
      'INT. HABITACIÓN DE MARTÍN - NOCHE (MADRUGADA) (CONT.)',
    ]);
  });

  it('makes each line its own beat instead of one 1,800-character block', () => {
    expect(starts(main?.elements)).toEqual([
      'action:La habitación es un micr',
      'action:La única luz proviene de',
      'action:MARTÍN (30s, aspecto dem',
      'action:En la pantalla, un VIDEO',
      'action:Un mensaje de "GAME OVER',
      'dialogue:MARTÍN',
      'action:Golpea suavemente la mes',
      'action:Martín se levanta, sus m',
      'action:Cierra los ojos. Silenci',
      'action:Y entonces, comienza.',
      'action:VISUALIZACIÓN DE LA PSIC',
      'dialogue:VOCES INTERNAS',
      'action:Las palabras no son clar',
      'action:SOBREIMPRESIONES FANTASM',
      'action:Un rostro infantil BURLÁ',
      'action:Una mano que lo EMPUJA.',
      'action:SÍMBOLOS abstractos de a',
      'action:Martín se APRIETA la cab',
      'action:La respiración de Martín',
      'action:Su rostro, bañado en un ',
    ]);
  });

  it('reads "NAME (direction) speech" on a single line', () => {
    expect(main?.elements[5]).toEqual({
      kind: 'dialogue',
      line: { character: 'MARTÍN', parenthetical: 'Para sí mismo, un susurro ronco', text: 'Otra vez... Joder.' },
    });
  });

  it('keeps a character introduction "NAME (30s, …) acts" as action', () => {
    expect(main?.elements[2]?.kind).toBe('action');
  });

  it('reads the inner voices as V.O. dialogue without swallowing the next line', () => {
    expect(main?.elements[11]).toEqual({
      kind: 'dialogue',
      line: {
        character: 'VOCES INTERNAS',
        extension: 'V.O.',
        parenthetical: 'SUSURROS SUPERPUESTOS, DISTORSIONADOS; Logorrea',
        text: 'No sirves para nada... Siempre lo arruinas todo... ¿Recuerdas cuándo...? Fracaso. Diminuto... insignificante... Están mirándote... juzgándote... Loco... te estás volviendo loco...',
      },
    });
  });

  it('does not take direction labels as characters', () => {
    const speakers = result.scenes.flatMap((s) => s.elements.flatMap((e) => (e.kind === 'dialogue' ? [e.line.character] : [])));
    expect(speakers).toEqual(['MARTÍN', 'VOCES INTERNAS']);
  });

  it('turns the FLASH CUT list into its own block of shots, with framing written in the text', () => {
    expect(flash?.elements).toEqual([
      { kind: 'silent', text: 'NEGRO.' },
      action('IMAGEN SÚBITA Y BRUTAL: Un PALO DE MADERA GRUESO Y ASTILLADO, empuñado por una mano borrosa, desciende a toda velocidad.'),
      { kind: 'action', text: 'OJOS DE NIÑO (LOS DE MARTÍN MÁS JOVEN) abiertos con terror puro.', shotType: 'extremeCloseUp' },
      action('SONIDO: Un GOLPE SECO, contundente, acompañado de un LEVE CRUJIDO ÓSEO.'),
      { kind: 'silent', text: 'NEGRO.' },
    ]);
  });

  it('continues the scene after the flash cut and ends at FADE TO BLACK', () => {
    expect(starts(cont?.elements)).toEqual([
      'action:Martín se INCORPORA de g',
      'action:La habitación está igual',
      'action:Mira el reloj digital en',
      'action:Solo han pasado tres min',
      'action:Martín deja caer la cabe',
      'transition:FADE TO BLACK.',
    ]);
  });

  it('leaves the notes after FADE TO BLACK out of the script and reports them', () => {
    expect(result.ignoredAfterEnd).toBe(5);
    expect(result.endMarker).toBe('FADE TO BLACK.');
    expect(JSON.stringify(result.scenes)).not.toContain('rotoscopia');
  });

  it('generates a storyboard with one shot per beat', () => {
    const sb = generateStoryboard(result.scenes);
    expect(sb.scenes.map((s) => s.shots.length)).toEqual([20, 5, 5]);
    expect(sb.scenes[1]?.shots[2]?.shotType).toBe('extremeCloseUp');
    expect(sb.scenes[1]?.shots.map((s) => s.kind)).toEqual(['silent', 'action', 'action', 'action', 'silent']);
  });
});
