import { assignBeat, updateScene } from './narrative/edit';
import { generateNarrative } from './narrative/extract';
import type { Narrative } from './narrative/types';
import type { Discipline } from './project';
import { parseScreenplay } from './screenplay/parser';
import { generateStoryboard } from './storyboard/generate';
import type { Storyboard } from './storyboard/types';

/**
 * Example projects preloaded for the demo. Both stories were written for
 * Perfect Pencil; no third-party material.
 */
export const SAMPLE_SCRIPT = `INT. ESTACIÓN DE METRO - NOCHE

Un tren se detiene. Las puertas se abren con un silbido.

MARA baja sola, con una carpeta de dibujos bajo el brazo.

MARA
¿Hay alguien?

GUARDIA (O.S.)
La última salida cerró hace diez minutos.

MARA
(sin voltear)
Entonces esperaré el primero de la mañana.

[PLANO EN SILENCIO]

[INSERTO] El reloj del andén marca las 00:41.

INT. ANDÉN VACÍO - NOCHE

Mara se sienta en una banca y abre la carpeta. Dibuja el andén tal como lo ve.

El GUARDIA se acerca con una linterna.

GUARDIA
No puede quedarse aquí. Son las reglas.

MARA
Deme diez minutos. Termino esta página y me voy.

El guardia mira el dibujo. Apaga la linterna.

EXT. AZOTEA - AMANECER

Mara abre la carpeta. El viento levanta una hoja y la lleva sobre la ciudad.

MARA
(sonríe)
Esa era la buena.
`;

export const SAMPLE_NOTES = `La isla sin faro
Kai llega a la isla como aprendiz del último farero.

Las reglas del farero
El farero le enseña a leer las mareas, pero le prohíbe subir a la torre.

La tormenta
Un barco pide auxilio y el faro está apagado. Kai desobedece y sube a la torre.

La lámpara rota
Kai descubre que la lámpara no funciona: alguien la rompió hace años.

Rutina en la isla
Kai repara redes y anota mareas. El farero evita hablar de la torre.

El diario escondido
Kai encuentra el diario del farero: él mismo apagó la luz la noche de un naufragio.

Enfrentamiento en la torre
Kai encara al farero. Él confiesa por qué apagó la luz y le pide que se vaya.

La luz vuelve
Kai repara la lámpara con piezas del barco varado. El faro alumbra de nuevo.`;

/** Author tensions for the eight scenes; scenes 3–5 stay flat on purpose. */
export const SAMPLE_TENSIONS = [2, 4, 6, 6, 5, 8, 9, 3] as const;

/** Beats placed by the "author"; the midpoint is left out on purpose. */
const SAMPLE_BEATS: Record<number, string> = {
  1: 'incitingIncident',
  2: 'plotPoint1',
  5: 'allIsLost',
  6: 'climax',
};

export interface SampleProject {
  name: string;
  discipline: Discipline;
  source: string;
  storyboard?: Storyboard;
  narrative?: Narrative;
}

function sampleNarrative(): Narrative {
  let n = generateNarrative(SAMPLE_NOTES, 'threeAct');
  n.scenes.forEach((scene, i) => {
    n = updateScene(n, scene.id, { tension: SAMPLE_TENSIONS[i] ?? 5 });
    const beat = SAMPLE_BEATS[i];
    if (beat) n = assignBeat(n, scene.id, beat);
  });
  return n;
}

/**
 * Samples in creation order. The storyboard comes last so it is listed first
 * (the library shows the most recently changed project on top).
 */
export function buildSamples(names: { storyboard: string; manga: string }): SampleProject[] {
  return [
    { name: names.manga, discipline: 'manga', source: SAMPLE_NOTES, narrative: sampleNarrative() },
    {
      name: names.storyboard,
      discipline: 'storyboard',
      source: SAMPLE_SCRIPT,
      storyboard: generateStoryboard(parseScreenplay(SAMPLE_SCRIPT)),
    },
  ];
}
