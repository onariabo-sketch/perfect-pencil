import { describe, expect, it } from 'vitest';
import type { Observation } from '../../core/copilot/types';
import { formatObservation } from './formatObservation';

const obs = (message: Observation['message'], params: Observation['params']): Observation => ({
  id: 'x',
  rule: 'flatTension',
  message,
  targetIds: [],
  params,
});

describe('formatObservation', () => {
  it('fills flat tension with a range', () => {
    expect(formatObservation(obs('flatTension', { from: 3, to: 5, min: 5, max: 6 }), 'intermediate')).toBe(
      'Escenas 3 a 5: la tensión no sale de 5–6. El tramo está plano; agrega un obstáculo o una revelación.',
    );
  });

  it('names the template and missing beats', () => {
    const text = formatObservation(
      obs('missingBeats', { template: 'threeAct', beats: 'midpoint,climax', count: 2 }),
      'formal',
    );
    expect(text).toBe('Faltan 2 beats de la estructura 3 actos: Punto medio, Clímax. Sin ellos, el arco queda incompleto; asígnelos a escenas existentes o agregue las que faltan.');
  });

  it('uses the singular for a single missing beat', () => {
    const one = obs('missingBeats', { template: 'threeAct', beats: 'midpoint', count: 1 });
    expect(formatObservation(one, 'formal')).toBe(
      'Falta el beat Punto medio de la estructura 3 actos. Sin él, el arco queda incompleto; asígnelo a una escena existente o agregue una nueva.',
    );
    expect(formatObservation(one, 'intermediate')).toBe('Falta el beat Punto medio de 3 actos. El arco queda incompleto; asígnalo a una escena o crea una nueva.');
  });

  it('uses a decimal comma for durations', () => {
    expect(
      formatObservation(obs('dialogueOverflow', { shot: '1.2', duration: 1.5, needed: 4 }), 'informal'),
    ).toBe('El plano 1.2 dura 1,5 s y el diálogo pide como 4 s. No cabe: alárgalo o divide el diálogo.');
  });
});
