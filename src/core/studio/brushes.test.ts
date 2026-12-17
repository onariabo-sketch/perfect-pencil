import { describe, expect, it } from 'vitest';
import { brushOf, opacityOf, outlineOf, paintStyle, stampsOf, strokeAlpha } from './brushes';
import { setLayerBlend } from './layers';
import { catchUp, pull } from './stabilizer';
import { emptyDrawing, type Stroke, type StrokePoint } from './types';
import { isDrawing, isStroke } from './validate';

const line = (n: number, brush?: Stroke['brush'], pressure = true): Stroke => ({
  id: 's',
  tool: 'brush',
  color: '#16161a',
  size: 20,
  pressure,
  points: Array.from({ length: n }, (_, i) => ({ x: i * 10, y: 0, p: 0.3 + (0.6 * i) / Math.max(1, n - 1), t: i * 8 })),
  ...(brush ? { brush } : {}),
});

describe('brush presets', () => {
  it('draws older strokes and the eraser with the round brush', () => {
    expect(brushOf(line(3))).toBe('round');
    expect(brushOf({ tool: 'eraser', brush: 'marker' })).toBe('round');
    expect(paintStyle(line(3))).toBe('segments');
    expect(paintStyle(line(3, 'ink'))).toBe('outline');
    expect(paintStyle(line(3, 'airbrush'))).toBe('stamps');
    expect(strokeAlpha(line(3, 'marker'))).toBeLessThan(1);
  });

  it('applies the colour opacity the user chose, but never to the eraser', () => {
    const faint = { ...line(3, 'marker'), opacity: 0.4 };
    expect(strokeAlpha(faint)).toBeCloseTo(0.5 * 0.4);
    expect(opacityOf({ tool: 'eraser', opacity: 0.4 })).toBe(1);
    expect(paintStyle({ tool: 'eraser', opacity: 0.4 })).toBe('segments');
    // A see-through round stroke is filled once, so its joints don't show darker.
    const round = { ...line(6), opacity: 0.5 };
    expect(paintStyle(round)).toBe('outline');
    expect(outlineOf(round, true).length).toBeGreaterThan(10);
    const air = line(12, 'airbrush');
    const half = stampsOf({ ...air, opacity: 0.5 });
    stampsOf(air).forEach((d, i) => expect(half[i]!.a).toBeCloseTo(d.a * 0.5));
  });

  it('accepts a stroke opacity in files only within range', () => {
    expect(isStroke({ ...line(2), opacity: 0.5 })).toBe(true);
    expect(isStroke({ ...line(2), opacity: 0 })).toBe(false);
    expect(isStroke({ ...line(2), opacity: 1.5 })).toBe(false);
    expect(isStroke({ ...line(2), opacity: '0.5' })).toBe(false);
  });

  it('builds an outline around ink strokes that stays within the brush size', () => {
    const poly = outlineOf(line(20, 'ink'), true);
    expect(poly.length).toBeGreaterThan(10);
    for (const [, y] of poly) expect(Math.abs(y)).toBeLessThanOrEqual(10.5);
  });

  it('gives the same outline every time, so saved strokes keep their look', () => {
    const s = line(15, 'pencil', false);
    expect(outlineOf(s, true)).toEqual(outlineOf(s, true));
  });

  it('places airbrush dots evenly, the same whether painted live or all at once', () => {
    const s = line(12, 'airbrush');
    const all = stampsOf(s);
    // 110 units at 2.4 apart, plus the first dot.
    expect(all.length).toBe(Math.floor(110 / 2.4) + 1);
    const firstPart = stampsOf({ ...s, points: s.points.slice(0, 6) });
    const rest = stampsOf(s, 6);
    expect([...firstPart, ...rest]).toEqual(all);
  });

  it('makes airbrush dots stronger with more pressure', () => {
    const dots = stampsOf(line(12, 'airbrush'));
    expect(dots[dots.length - 1]!.a).toBeGreaterThan(dots[0]!.a);
  });
});

describe('stabilizer', () => {
  const at = (x: number, y = 0): StrokePoint => ({ x, y, p: 0.5, t: 0 });

  it('keeps the line still while the pointer is within reach', () => {
    expect(pull(at(0), at(3), 5)).toBeNull();
  });

  it('pulls the line towards the pointer, a string length behind it', () => {
    const next = pull(at(0), at(20), 5)!;
    expect(next.x).toBeCloseTo(15);
    expect(next.y).toBeCloseTo(0);
  });

  it('follows the pointer exactly when off', () => {
    expect(pull(at(0), at(1), 0)).toEqual(at(1));
  });

  it('closes the gap to where the pen was lifted', () => {
    const pts = catchUp(at(0), at(10), 2);
    expect(pts).toHaveLength(5);
    expect(pts[pts.length - 1]!.x).toBe(10);
  });
});

describe('saved files stay compatible', () => {
  it('accepts strokes with or without a brush, and rejects unknown brushes', () => {
    expect(isStroke(line(2))).toBe(true);
    expect(isStroke(line(2, 'ink'))).toBe(true);
    expect(isStroke({ ...line(2), brush: 'glitter' })).toBe(false);
  });

  it('stores the normal blend as absent, like layers made before blend modes', () => {
    const d = emptyDrawing('Capa 1');
    const id = d.layers[0]!.id;
    const multiplied = setLayerBlend(d, id, 'multiply');
    expect(multiplied.layers[0]!.blend).toBe('multiply');
    expect(isDrawing(multiplied)).toBe(true);
    const back = setLayerBlend(multiplied, id, 'normal');
    expect('blend' in back.layers[0]!).toBe(false);
    expect(setLayerBlend(back, id, 'normal')).toBe(back);
    expect(isDrawing({ ...d, layers: [{ ...d.layers[0]!, blend: 'glow' }] })).toBe(false);
  });
});
