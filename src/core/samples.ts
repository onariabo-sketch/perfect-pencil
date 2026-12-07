import { assignBeat, updateScene } from './narrative/edit';
import { generateNarrative } from './narrative/extract';
import type { Narrative } from './narrative/types';
import type { Discipline } from './project';
import { parseScreenplay } from './screenplay/parser';
import { buildStoryboard } from './storyboard/build';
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

/**
 * "Escena de prueba": a scene sent by the founder to test the parser (one
 * paragraph per line, inline dialogue, a slow fade). Character names were
 * replaced by roles.
 */
export const SAMPLE_TEST_SCENE = `ESCENA 2
INT. CONSULTORIO DEL TERAPEUTA - DÍA
Un espacio austero, funcional, con el aire inconfundible de un HOSPITAL PÚBLICO con recursos limitados. Las paredes, pintadas de un blanco que alguna vez fue brillante, ahora lucen un tono amarillento y alguna que otra marca de desgaste. Un escritorio metálico simple, ordenado con una pulcritud casi obsesiva: un bloc de notas, un bolígrafo, un teléfono fijo antiguo. Dos sillas de plástico duro frente al escritorio. Una ventana con barrotes da a un patio interior de cemento.
TERAPEUTA (50s, impecablemente vestido con una bata blanca ligeramente gastada pero limpia. Gafas de montura fina descansan sobre una nariz recta. Su expresión es analítica, distante, con una pátina de fatiga profesional apenas perceptible en la comisura de los labios) está sentado tras el escritorio. Revisa unas notas sin levantar la vista.
Frente a él, PACIENTE (de la Escena 1) está sentado al borde de la silla, encogido, como si quisiera ocupar el menor espacio posible. Juega nerviosamente con sus dedos.
TERAPEUTA (Sin mirarlo, con tono neutro) Continúe, Paciente. Mencionaba que los días se han vuelto... una tortura.
PACIENTE (Voz baja, tímida, cargada de emoción contenida) Sí, doctor. Es... constante. Una presión aquí. (Se toca el pecho). Y una rabia... que no sé dónde meter. Pienso en ellos, en los que... bueno, ya sabe. Y ellos... ellos están bien. Tienen sus vidas, sus familias, sus trabajos... como si nada. Sin una pizca de... de lo que yo siento. Y eso me...
Un nudo parece formarse en su garganta.
TERAPEUTA (Levanta la vista brevemente, una mirada que parece atravesar a Paciente más que verlo. Anota algo en su bloc.) El sentimiento de injusticia. Comprensible, dadas sus experiencias previas y su actual diagnóstico de espectro paranoide.
PACIENTE (Traga saliva, un poco más firme) Y con el tiempo... todo este estrés, este cansancio... siento que me he vuelto... un resentido. Un resentido social. A veces... busco... (duda) busco la perversión, ¿sabe? Como un... un alivio. Algo que me haga sentir diferente a esta... a esta vida tan mala.
El terapeuta asiente lentamente, su rostro impasible. Una pausa.
TERAPEUTA Comportamientos de evasión o búsqueda de sensaciones intensas. También documentado.
TERAPEUTA
(Cambiando ligeramente de táctica, quizás recordando una nota anterior o simplemente siguiendo protocolo)
¿Y los sueños, Paciente? Mencionaste la última vez que estabas teniendo sueños... diferentes. ¿Ha continuado eso?

Paciente baja la mirada. Pero de pronto, una pequeña, casi imperceptible chispa de algo parecido al entusiasmo ilumina sus ojos fatigados. Se inclina un poco hacia adelante.
Paciente Sí. El sueño... se repite. Es... estoy en un vacío, oscuro, pero no da miedo. Y siento... aquí... (Se toca el pecho) ...algo que nace. Una fuerza. ¡Se siente tan real, doctor! Fluye por mi brazo... hasta la mano y... Una llama de colores... como verde jade, muy brillante, con reflejos amarillos... y a veces como fucsia... Es...
TERAPEUTA (Interrumpe, su voz no es agresiva, pero sí firme, cortante, como un bisturí preciso. Levanta una mano sutilmente.) Paciente.
La incipiente luz en los ojos de Paciente se apaga de golpe. Se retrae visiblemente en la silla, como un niño reprendido.
TERAPEUTA (CONT.) Ya hemos establecido en sesiones anteriores que en este espacio nos centramos en la realidad tangible, en los hechos y en las estrategias para manejar su condición. Lo que usted describe como "sueños recurrentes" con elementos fantásticos...
PACIENTE (Murmura, casi inaudible) Pero se sentía tan...
TERAPEUTA (Continúa, implacable en su profesionalismo) ...son, desde una perspectiva clínica, elaboraciones oníricas complejas, posiblemente manifestaciones de su estrés subyacente o, en el peor de los casos, pródromos de episodios alucinatorios que debemos vigilar. La fantasía, Paciente, puede ser un refugio tentador, pero es, en esencia, patológica cuando interfiere con la percepción de la realidad. Como su terapeuta, no puedo, ni debo, fomentar la exploración de lo que usted llama "poderes fantásticos" o visiones que se desvían de una base empírica.
Paciente ya no lo mira. Su vista se pierde en las baldosas desgastadas del suelo. Asiente con la cabeza casi imperceptiblemente, una marioneta a la que le han cortado los hilos.
TERAPEUTA (Ajustándose las gafas, su tono ahora es el de un catedrático exponiendo una tesis) Lo que usted percibe como una "llama de colores jade, amarillo y fucsia" puede interpretarse, por ejemplo, como una sinestesia inducida por la intensidad emocional del sueño, o una representación simbólica de una necesidad no resuelta de... digamos... purificación o transformación. El manual diagnóstico ofrece varias vías interpretativas para este tipo de fenómenos, todas ellas ancladas en la neuroquímica y la psicopatología. Es importante que no les otorgue un significado que trascienda la explicación científica, ya que eso solo reforzaría los patrones de pensamiento disfuncionales que intentamos...
La voz del terapeuta continúa, precisa, metódica, pero para Paciente (y para nosotros), sus palabras comienzan a perder nitidez, a volverse un murmullo monótono.
La cámara se CENTRA LENTAMENTE en el rostro de PACIENTE. Su expresión es vacía, resignada.
SONIDO: La voz de TERAPEUTA (O.S.) comienza a BAJAR DE VOLUMEN gradualmente, mezclándose con los ruidos ambientales del hospital, hasta volverse casi indistinguible.
Simultáneamente, un ZUMBIDO AGUDO Y DESAGRADABLE, casi electrónico, comienza a CRECER en intensidad, partiendo de un nivel bajo hasta volverse el sonido predominante. Es un zumbido que evoca tensión, incomodidad, casi dolor.
La imagen de PACIENTE, perdido en su alienación, se mantiene mientras el zumbido llega a su clímax.
LENTO FUNDIDO A NEGRO. (El ZUMBIDO persiste unos segundos sobre el negro y luego CORTA abruptamente, o se enlaza con el sonido de la siguiente escena).
________________________________________
`;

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
 * Samples in creation order. The demo storyboard comes last so it is listed
 * first (the library shows the most recently changed project on top).
 */
export function buildSamples(names: { storyboard: string; manga: string; testScene: string }): SampleProject[] {
  const test = buildStoryboard(SAMPLE_TEST_SCENE);
  return [
    {
      name: names.testScene,
      discipline: 'storyboard',
      source: SAMPLE_TEST_SCENE,
      ...(test.kind === 'ok' ? { storyboard: test.storyboard } : {}),
    },
    { name: names.manga, discipline: 'manga', source: SAMPLE_NOTES, narrative: sampleNarrative() },
    {
      name: names.storyboard,
      discipline: 'storyboard',
      source: SAMPLE_SCRIPT,
      storyboard: generateStoryboard(parseScreenplay(SAMPLE_SCRIPT)),
    },
  ];
}
