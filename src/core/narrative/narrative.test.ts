import { describe, expect, it } from 'vitest';
import { CLEAN_SCRIPT } from '../screenplay/fixtures';
import { tensionPath, yForTension } from './chart';
import { addScene, assignBeat, deleteScene, moveScene, setTemplate, updateScene } from './edit';
import { extractScenes, generateNarrative } from './extract';
import { NOTES } from './fixtures';
import { TEMPLATES, TEMPLATE_IDS, expectedScene, expectedSlot } from './templates';
import { DEFAULT_TENSION, type Narrative } from './types';

describe('templates', () => {
  it('has the five frameworks with ordered beats inside 0–1', () => {
    expect(TEMPLATE_IDS).toEqual(['threeAct', 'kishotenketsu', 'herosJourney', 'villainsPath', 'hermitsPath']);
    for (const id of TEMPLATE_IDS) {
      const positions = TEMPLATES[id].beats.map((b) => b.position);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
      expect(positions.every((p) => p >= 0 && p <= 1)).toBe(true);
    }
    expect(TEMPLATES.herosJourney.beats).toHaveLength(12);
  });

  it('maps a beat position to the expected scene', () => {
    expect(expectedSlot(0.5, 11)).toBe(5);
    expect(expectedScene(0.5, 11)).toBe(6);
    expect(expectedScene(0.9, 10)).toBe(9);
    expect(expectedScene(0.12, 1)).toBe(1);
  });
});

describe('extractScenes', () => {
  it('uses scene headings for screenplay text', () => {
    const scenes = extractScenes(CLEAN_SCRIPT);
    expect(scenes.map((s) => s.title)).toEqual(['INT. ESTACIÓN DE METRO - NOCHE', 'EXT. AZOTEA - AMANECER']);
    expect(scenes[0]?.summary).toContain('MARA: ¿Hay alguien?');
    expect(scenes.every((s) => s.tension === DEFAULT_TENSION)).toBe(true);
  });

  it('splits loose notes into paragraphs with a title each', () => {
    const scenes = extractScenes(NOTES);
    expect(scenes.map((s) => s.title)).toEqual([
      'La isla sin faro',
      'El farero le enseña a leer las mareas, pero le prohíbe…',
      'Una noche de tormenta un barco pide auxilio y el faro está…',
      'La lámpara no funciona',
      'Enfrentamiento en la torre.',
    ]);
    expect(scenes[0]?.summary).toBe('Kai llega a la isla como aprendiz del último farero.');
    expect(scenes[4]?.summary).toBe('Enfrentamiento en la torre. El farero confiesa por qué apagó la luz.');
  });

  it('returns nothing for empty text', () => {
    expect(extractScenes('  \n ')).toEqual([]);
  });
});

describe('editing', () => {
  const base: Narrative = generateNarrative(NOTES, 'threeAct');
  const [a, b, c] = base.scenes;

  it('clamps tension to 0–10 integers', () => {
    expect(updateScene(base, a!.id, { tension: 14 }).scenes[0]?.tension).toBe(10);
    expect(updateScene(base, a!.id, { tension: -2.4 }).scenes[0]?.tension).toBe(0);
    expect(updateScene(base, a!.id, { tension: 7.6 }).scenes[0]?.tension).toBe(8);
  });

  it('keeps each beat on a single scene', () => {
    const one = assignBeat(base, a!.id, 'midpoint');
    const moved = assignBeat(one, b!.id, 'midpoint');
    expect(moved.scenes[0]?.beatId).toBeUndefined();
    expect(moved.scenes[1]?.beatId).toBe('midpoint');
    expect(assignBeat(moved, b!.id, undefined).scenes[1]?.beatId).toBeUndefined();
  });

  it('drops beat tags that the new template does not have', () => {
    const tagged = assignBeat(assignBeat(base, a!.id, 'climax'), c!.id, 'ki');
    const switched = setTemplate(tagged, 'kishotenketsu');
    expect(switched.templateId).toBe('kishotenketsu');
    expect(switched.scenes[0]?.beatId).toBeUndefined();
    expect(switched.scenes[2]?.beatId).toBe('ki');
  });

  it('adds, deletes and reorders scenes', () => {
    expect(addScene(base, 'Nueva').scenes.at(-1)).toMatchObject({ title: 'Nueva', tension: DEFAULT_TENSION });
    expect(deleteScene(base, a!.id).scenes).toHaveLength(base.scenes.length - 1);
    expect(moveScene(base, 0, 2).scenes.map((s) => s.id).slice(0, 3)).toEqual([b!.id, c!.id, a!.id]);
  });
});

describe('chart', () => {
  const g = { firstX: 100, pitch: 200, top: 10, height: 100 };

  it('maps tension 10 to the top and 0 to the bottom', () => {
    expect(yForTension(10, g)).toBe(10);
    expect(yForTension(0, g)).toBe(110);
  });

  it('draws one point per scene', () => {
    expect(tensionPath([0, 5, 10], g)).toBe('M100 110 L300 60 L500 10');
  });
});
