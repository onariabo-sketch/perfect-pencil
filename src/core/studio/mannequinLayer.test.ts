import { describe, expect, it } from 'vitest';
import { addLayer } from './layers';
import { newFigure, MAX_FIGURES } from './mannequin';
import {
  MANNEQUIN_LAYER_ID,
  addFigure,
  figureBlock,
  figuresOf,
  mannequinLayer,
  openMannequinLayer,
  putFigure,
  raiseFigure,
  removeFigure,
} from './mannequinLayer';
import { openPerspectiveLayer, PERSPECTIVE_LAYER_ID } from './perspective';
import { emptyDrawing, MAX_LAYERS } from './types';
import { isDrawing } from './validate';

const page = { width: 2100, height: 2970 };

describe('mannequin layer', () => {
  it('opens at the bottom, see-through, keeping the active layer', () => {
    const d = addLayer(emptyDrawing('Capa 1'), 'l2', 'Capa 2');
    const m = openMannequinLayer(d, 'Muñecos');
    expect(m.layers[0]!.id).toBe(MANNEQUIN_LAYER_ID);
    expect(m.layers[0]!.opacity).toBeLessThan(1);
    expect(m.activeLayerId).toBe('l2');
    expect(openMannequinLayer(m, 'Muñecos')).toBe(m);
  });

  it('sits above the perspective layer', () => {
    const p = openPerspectiveLayer(emptyDrawing('Capa 1'), 'Perspectiva');
    const m = openMannequinLayer(p, 'Muñecos');
    expect(m.layers.map((l) => l.id).slice(0, 2)).toEqual([PERSPECTIVE_LAYER_ID, MANNEQUIN_LAYER_ID]);
  });

  it('needs a free layer slot', () => {
    let d = emptyDrawing('Capa 1');
    for (let i = 2; i <= MAX_LAYERS; i++) d = addLayer(d, `l${i}`, `Capa ${i}`);
    expect(openMannequinLayer(d, 'Muñecos')).toBe(d);
  });

  it('adds, changes, raises and removes figures, and saves them', () => {
    let d = openMannequinLayer(emptyDrawing('Capa 1'), 'Muñecos');
    const a = newFigure('a', 'meso', page);
    const b = newFigure('b', 'child', page);
    d = addFigure(addFigure(d, a), b);
    expect(figuresOf(d).map((f) => f.id)).toEqual(['a', 'b']);
    expect(isDrawing(d)).toBe(true);
    d = raiseFigure(d, 'a');
    expect(figuresOf(d).map((f) => f.id)).toEqual(['b', 'a']);
    d = putFigure(d, { ...a, height: 160 });
    expect(figuresOf(d).find((f) => f.id === 'a')!.height).toBe(160);
    expect(putFigure(d, newFigure('zz', 'meso', page))).toBe(d);
    d = removeFigure(removeFigure(d, 'a'), 'b');
    expect(mannequinLayer(d)!.figures).toBeUndefined();
  });

  it('a saved page with a broken figure is refused', () => {
    let d = openMannequinLayer(emptyDrawing('Capa 1'), 'Muñecos');
    d = addFigure(d, newFigure('a', 'meso', page));
    const broken = {
      ...d,
      layers: d.layers.map((l) => (l.id === MANNEQUIN_LAYER_ID ? { ...l, figures: [{ ...l.figures![0]!, weight: -1 }] } : l)),
    };
    expect(isDrawing(broken)).toBe(false);
  });

  it('caps the number of figures', () => {
    let d = openMannequinLayer(emptyDrawing('Capa 1'), 'Muñecos');
    for (let i = 0; i < MAX_FIGURES + 3; i++) d = addFigure(d, newFigure(`f${i}`, 'meso', page));
    expect(figuresOf(d)).toHaveLength(MAX_FIGURES);
  });

  it('leaves a locked or hidden layer alone', () => {
    const d = openMannequinLayer(emptyDrawing('Capa 1'), 'Muñecos');
    const locked = { ...d, layers: d.layers.map((l) => (l.id === MANNEQUIN_LAYER_ID ? { ...l, locked: true } : l)) };
    expect(figureBlock(locked)).toBe('locked');
    expect(addFigure(locked, newFigure('a', 'meso', page))).toBe(locked);
    const hidden = { ...d, layers: d.layers.map((l) => (l.id === MANNEQUIN_LAYER_ID ? { ...l, visible: false } : l)) };
    expect(figureBlock(hidden)).toBe('hidden');
  });
});
