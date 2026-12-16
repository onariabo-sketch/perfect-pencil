import { describe, expect, it } from 'vitest';
import {
  deleteSelection,
  duplicateSelection,
  pointInPolygon,
  pushStrokes,
  selectionBounds,
  strokesInLasso,
  transformMatrix,
  transformSelection,
} from './edit';
import { addStrokes } from './history';
import {
  activeLayer,
  addLayer,
  clipGroups,
  setLayerAdjust,
  setLayerClipped,
  setLayerLocked,
} from './layers';
import { mirrorStroke, shapePoints } from './shapes';
import { emptyDrawing, MAX_SIZE, NEUTRAL_ADJUST, type Drawing, type Stroke } from './types';
import { isDrawing } from './validate';

const line = (id: string, x0: number, y0: number, x1: number, y1: number, tool: Stroke['tool'] = 'brush'): Stroke => ({
  id,
  tool,
  color: '#16161a',
  size: 10,
  pressure: false,
  points: [
    { x: x0, y: y0, p: 1, t: 0 },
    { x: (x0 + x1) / 2, y: (y0 + y1) / 2, p: 1, t: 1 },
    { x: x1, y: y1, p: 1, t: 2 },
  ],
});
const page = (...strokes: Stroke[]): Drawing => addStrokes(emptyDrawing('Capa 1'), strokes);
const ids = (d: Drawing) => activeLayer(d).strokes.map((s) => s.id);
const square = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];

describe('lasso selection', () => {
  it('knows inside from outside', () => {
    expect(pointInPolygon({ x: 50, y: 50 }, square)).toBe(true);
    expect(pointInPolygon({ x: 150, y: 50 }, square)).toBe(false);
  });

  it('takes strokes with most of their points inside, never erasers', () => {
    const d = page(
      line('in', 10, 10, 90, 90),
      line('half-out', 50, 50, 250, 250),
      line('out', 200, 200, 300, 300),
      line('rub', 20, 20, 30, 30, 'eraser'),
    );
    expect(strokesInLasso(d, square)).toEqual(['in']);
    expect(strokesInLasso(d, square.slice(0, 2))).toEqual([]);
  });

  it('measures the selected strokes, ink width included', () => {
    const d = page(line('a', 10, 20, 30, 40), line('b', 50, 5, 60, 6));
    expect(selectionBounds(d, new Set(['a', 'b']))).toEqual({ minX: 5, minY: 0, maxX: 65, maxY: 45 }); // half the width around the line
    expect(selectionBounds(d, new Set(['nope']))).toBeNull();
  });
});

describe('transforming a selection (vector, so lossless)', () => {
  const d = page(line('a', 0, 0, 100, 0), line('b', 0, 50, 100, 50));
  const sel = new Set(['a']);

  it('moves only the selected strokes', () => {
    const next = transformSelection(d, sel, transformMatrix({ x: 0, y: 0 }, 10, 20, 1, 1, 0));
    const [a, b] = activeLayer(next).strokes;
    expect(a!.points[0]).toMatchObject({ x: 10, y: 20 });
    expect(b).toBe(activeLayer(d).strokes[1]);
  });

  it('scales the width with the shape, within the brush limits', () => {
    const twice = transformSelection(d, sel, transformMatrix({ x: 0, y: 0 }, 0, 0, 2, 2, 0));
    expect(activeLayer(twice).strokes[0]!.points[2]).toMatchObject({ x: 200, y: 0 });
    expect(activeLayer(twice).strokes[0]!.size).toBeCloseTo(20);
    const huge = transformSelection(d, sel, transformMatrix({ x: 0, y: 0 }, 0, 0, 50, 50, 0));
    expect(activeLayer(huge).strokes[0]!.size).toBe(MAX_SIZE);
  });

  it('rotates about the centre and flips without changing the width', () => {
    const turned = transformSelection(d, sel, transformMatrix({ x: 50, y: 0 }, 0, 0, 1, 1, Math.PI / 2));
    const p = activeLayer(turned).strokes[0]!.points[0]!;
    expect(p.x).toBeCloseTo(50);
    expect(p.y).toBeCloseTo(-50);
    const flipped = transformSelection(d, sel, transformMatrix({ x: 50, y: 0 }, 0, 0, -1, 1, 0));
    expect(activeLayer(flipped).strokes[0]!.points[0]!.x).toBeCloseTo(100);
    expect(activeLayer(flipped).strokes[0]!.size).toBe(10);
  });

  it('leaves the drawing alone for no change or a locked layer', () => {
    expect(transformSelection(d, sel, [1, 0, 0, 1, 0, 0])).toBe(d);
    const locked = setLayerLocked(d, activeLayer(d).id, true);
    expect(transformSelection(locked, sel, transformMatrix({ x: 0, y: 0 }, 5, 5, 1, 1, 0))).toBe(locked);
    expect(deleteSelection(locked, sel)).toBe(locked);
  });

  it('deletes and duplicates', () => {
    expect(ids(deleteSelection(d, sel))).toEqual(['b']);
    let n = 0;
    const copy = duplicateSelection(d, sel, 5, 5, () => `copy${++n}`);
    expect(copy.ids).toEqual(['copy1']);
    expect(ids(copy.drawing)).toEqual(['a', 'b', 'copy1']);
    expect(activeLayer(copy.drawing).strokes[2]!.points[0]).toMatchObject({ x: 5, y: 5 });
  });
});

describe('warp', () => {
  it('pushes nearby points most and far points not at all', () => {
    const s = line('a', 0, 0, 100, 0);
    const [out] = pushStrokes([s], { x: 50, y: 0 }, { x: 0, y: 10 }, 40);
    expect(out!.points[1]!.y).toBeCloseTo(10);
    expect(out!.points[0]).toBe(s.points[0]);
    const [same] = pushStrokes([s], { x: 500, y: 500 }, { x: 0, y: 10 }, 40);
    expect(same).toBe(s);
  });
});

describe('shapes and symmetry', () => {
  it('draws a straight line that snaps to 45° with Shift', () => {
    const pts = shapePoints('line', { x: 0, y: 0 }, { x: 100, y: 10 }, true, 10);
    expect(pts[pts.length - 1]!.y).toBeCloseTo(0);
    expect(pts.length).toBeGreaterThan(5);
  });

  it('closes rectangles and ellipses; Shift makes a square', () => {
    const rect = shapePoints('rect', { x: 0, y: 0 }, { x: 100, y: 40 }, true, 10);
    expect(rect[0]).toMatchObject({ x: 0, y: 0 });
    expect(rect[rect.length - 1]).toMatchObject({ x: 0, y: 0 });
    expect(Math.max(...rect.map((p) => p.y))).toBeCloseTo(100);
    const ell = shapePoints('ellipse', { x: 0, y: 0 }, { x: 100, y: 50 }, false, 10);
    expect(ell[0]!.x).toBeCloseTo(ell[ell.length - 1]!.x);
    expect(ell.length).toBeGreaterThanOrEqual(24);
  });

  it('mirrors across the page centre', () => {
    const m = mirrorStroke(line('a', 10, 0, 20, 0), 50, 'm');
    expect(m.id).toBe('m');
    expect(m.points.map((p) => p.x)).toEqual([90, 85, 80]);
  });
});

describe('layer colour and clipping', () => {
  const d = addLayer(emptyDrawing('Capa 1'), 'l2', 'Capa 2');
  const id = activeLayer(d).id;

  it('stores colour changes clamped, and neutral as nothing', () => {
    const tinted = setLayerAdjust(d, id, { hue: 400, saturation: 150.4, brightness: -5 });
    expect(activeLayer(tinted).adjust).toEqual({ hue: 180, saturation: 150, brightness: 0 });
    expect(isDrawing(tinted)).toBe(true);
    expect(activeLayer(setLayerAdjust(tinted, id, NEUTRAL_ADJUST)).adjust).toBeUndefined();
    expect(setLayerAdjust(d, id, NEUTRAL_ADJUST)).toBe(d);
  });

  it('clips a layer to the one below and groups them', () => {
    const clipped = setLayerClipped(d, id, true);
    expect(activeLayer(clipped).clipped).toBe(true);
    expect(isDrawing(clipped)).toBe(true);
    expect(clipGroups(clipped.layers).map((g) => g.map((l) => l.id))).toEqual([[clipped.layers[0]!.id, id]]);
    expect(activeLayer(setLayerClipped(clipped, id, false)).clipped).toBeUndefined();
    expect(clipGroups(d.layers)).toHaveLength(2);
  });

  it('refuses unknown values from a file', () => {
    const bad = { ...d, layers: d.layers.map((l) => ({ ...l, adjust: { hue: 999, saturation: 100, brightness: 100 } })) };
    expect(isDrawing(bad)).toBe(false);
    const bad2 = { ...d, layers: d.layers.map((l) => ({ ...l, clipped: 'yes' })) };
    expect(isDrawing(bad2)).toBe(false);
  });
});
