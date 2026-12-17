import { describe, expect, it } from 'vitest';
import { DEFAULT_PILL, parsePill, PILL_EDGE } from './pill';
import { classifyTap, touchDraws } from './gestures';
import { addStroke, canRedo, canUndo, commit, redo, startHistory, undo, MAX_STEPS } from './history';
import { LatencyMeter, latencyStats, percentile } from './latency';
import { appendPoint, strokeBounds, usesPressure, widthAt } from './stroke';
import { emptyDrawing, type Drawing, type Stroke, type StrokePoint } from './types';
import { isDrawing } from './validate';
import { fitPage, pageVisible, STRIP_FIT_RATIO, MAX_SCALE, MIN_SCALE, panBy, pinch, toPage, toScreen, wheel, zoomAt } from './view';

const blank = () => emptyDrawing('Capa 1');
const ids = (d: Drawing) => d.layers[0]!.strokes.map((s) => s.id);
const withStrokes = (strokes: Stroke[]): Drawing => {
  const d = blank();
  return { ...d, layers: [{ ...d.layers[0]!, strokes }] };
};
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);
const stroke = (id: string, points: StrokePoint[] = [{ x: 0, y: 0, p: 1, t: 0 }]): Stroke => ({
  id,
  tool: 'brush',
  color: '#16161a',
  size: 10,
  pressure: true,
  points,
});

describe('view transform', () => {
  const v = { scale: 2, x: 100, y: 50 };

  it('maps page ↔ screen both ways', () => {
    expect(toScreen(v, { x: 10, y: 20 })).toEqual({ x: 120, y: 90 });
    expect(toPage(v, { x: 120, y: 90 })).toEqual({ x: 10, y: 20 });
  });

  it('fits and centres the page with a margin', () => {
    const f = fitPage({ width: 1000, height: 800 }, { width: 2100, height: 2970 }, 20);
    close(f.scale, 760 / 2970);
    close(f.y, 20);
    close(f.x, (1000 - 2100 * f.scale) / 2);
  });

  it('fits a landscape 16:9 page by its width', () => {
    const f = fitPage({ width: 1000, height: 800 }, { width: 2880, height: 1620 }, 20);
    close(f.scale, 960 / 2880);
    close(f.x, 20);
    close(f.y, (800 - 1620 * f.scale) / 2);
  });

  it('shows the top of a webtoon strip at a usable size instead of shrinking it whole', () => {
    const strip = { width: 1600, height: 9600 };
    const f = fitPage({ width: 1000, height: 800 }, strip, 20);
    close(f.scale, 760 / (1600 * STRIP_FIT_RATIO));
    close(f.y, 20);
    close(f.x, (1000 - 1600 * f.scale) / 2);
    // Far larger than fitting the whole strip, and the strip continues below the view.
    expect(f.scale).toBeGreaterThan((760 / 9600) * 3);
    expect(f.y + strip.height * f.scale).toBeGreaterThan(800);
    // A narrow viewport is limited by its width.
    const narrow = fitPage({ width: 400, height: 1000 }, strip, 20);
    close(narrow.scale, 360 / 1600);
  });

  it('zooms around an anchor, keeping that page point still', () => {
    const anchor = { x: 300, y: 200 };
    const before = toPage(v, anchor);
    const z = zoomAt(v, 1.5, anchor);
    close(z.scale, 3);
    const after = toPage(z, anchor);
    close(after.x, before.x);
    close(after.y, before.y);
  });

  it('clamps the zoom range', () => {
    expect(zoomAt(v, 1000, { x: 0, y: 0 }).scale).toBe(MAX_SCALE);
    expect(zoomAt(v, 0.0001, { x: 0, y: 0 }).scale).toBe(MIN_SCALE);
  });

  it('knows when the page has left the viewport', () => {
    const page = { width: 100, height: 100 };
    const box = { width: 400, height: 300 };
    expect(pageVisible({ scale: 1, x: 10, y: 10 }, page, box)).toBe(true);
    expect(pageVisible({ scale: 1, x: -99, y: 10 }, page, box)).toBe(true);
    expect(pageVisible({ scale: 1, x: -100, y: 10 }, page, box)).toBe(false);
    expect(pageVisible({ scale: 2, x: 10, y: 300 }, page, box)).toBe(false);
  });

  it('pans', () => {
    expect(panBy(v, 5, -5)).toEqual({ scale: 2, x: 105, y: 45 });
  });

  it('pinches: scale follows finger distance, the midpoint carries the page', () => {
    const before: [{ x: number; y: number }, { x: number; y: number }] = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ];
    const after: typeof before = [
      { x: 60, y: 130 },
      { x: 260, y: 130 },
    ];
    const grabbed = toPage(v, { x: 150, y: 100 });
    const p = pinch(v, before, after);
    close(p.scale, 4);
    const now = toPage(p, { x: 160, y: 130 });
    close(now.x, grabbed.x);
    close(now.y, grabbed.y);
  });

  it('wheel pans, ctrl+wheel zooms in on negative delta', () => {
    expect(wheel(v, { deltaX: 10, deltaY: 20, ctrlKey: false }, { x: 0, y: 0 })).toEqual({ scale: 2, x: 90, y: 30 });
    // One mouse notch zooms about 28 %, however large its delta.
    close(wheel(v, { deltaX: 0, deltaY: -100, ctrlKey: true }, { x: 0, y: 0 }).scale, 2 * Math.exp(0.25));
    close(wheel(v, { deltaX: 0, deltaY: -1000, ctrlKey: true }, { x: 0, y: 0 }).scale, 2 * Math.exp(0.25));
    close(wheel(v, { deltaX: 0, deltaY: 4, ctrlKey: true }, { x: 0, y: 0 }).scale, 2 * Math.exp(-0.02));
  });
});

describe('stroke geometry', () => {
  it('follows pen pressure with a floor; mouse and touch keep the width', () => {
    close(widthAt({ size: 20, pressure: true }, 1), 20);
    close(widthAt({ size: 20, pressure: true }, 0), 3);
    close(widthAt({ size: 20, pressure: true }, 0.5), 11.5);
    expect(widthAt({ size: 20, pressure: false }, 0.1)).toBe(20);
    expect(usesPressure('pen')).toBe(true);
    expect(usesPressure('mouse')).toBe(false);
  });

  it('drops samples closer than the step but keeps the strongest pressure', () => {
    const pts: StrokePoint[] = [];
    expect(appendPoint(pts, { x: 0, y: 0, p: 0.2, t: 0 }, 1)).toBe(true);
    expect(appendPoint(pts, { x: 0.5, y: 0, p: 0.9, t: 4 }, 1)).toBe(false);
    expect(appendPoint(pts, { x: 2, y: 0, p: 0.4, t: 8 }, 1)).toBe(true);
    expect(pts.map((p) => p.p)).toEqual([0.9, 0.4]);
  });

  it('measures bounds including the half width', () => {
    const s = stroke('a', [
      { x: 10, y: 10, p: 1, t: 0 },
      { x: 30, y: 50, p: 1, t: 1 },
    ]);
    expect(strokeBounds(s)).toEqual({ minX: 5, minY: 5, maxX: 35, maxY: 55 });
  });
});

describe('undo / redo history', () => {
  it('undoes and redoes strokes in order, and a new stroke clears redo', () => {
    let h = startHistory(blank());
    h = commit(h, addStroke(h.present, stroke('a')));
    h = commit(h, addStroke(h.present, stroke('b')));
    expect(ids(h.present)).toEqual(['a', 'b']);
    h = undo(h);
    expect(ids(h.present)).toEqual(['a']);
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(ids(h.present)).toEqual(['a', 'b']);
    h = undo(undo(h));
    expect(canUndo(h)).toBe(false);
    h = commit(h, addStroke(h.present, stroke('c')));
    expect(canRedo(h)).toBe(false);
    expect(ids(h.present)).toEqual(['c']);
  });

  it('ignores undo/redo at the ends and caps the history', () => {
    const h0 = startHistory(blank());
    expect(undo(h0)).toBe(h0);
    expect(redo(h0)).toBe(h0);
    let h = h0;
    for (let i = 0; i < MAX_STEPS + 20; i++) h = commit(h, addStroke(h.present, stroke(String(i))));
    expect(h.past).toHaveLength(MAX_STEPS);
  });
});

describe('multi-finger taps', () => {
  it('two fingers undo, three redo; long or moving touches do nothing', () => {
    expect(classifyTap({ maxFingers: 2, duration: 120, maxMove: 3 })).toBe('undo');
    expect(classifyTap({ maxFingers: 3, duration: 200, maxMove: 5 })).toBe('redo');
    expect(classifyTap({ maxFingers: 2, duration: 600, maxMove: 3 })).toBeNull();
    expect(classifyTap({ maxFingers: 2, duration: 100, maxMove: 40 })).toBeNull();
    expect(classifyTap({ maxFingers: 1, duration: 100, maxMove: 0 })).toBeNull();
    // Two fingers held still: «hold»; held too long, or moved, it's nothing.
    expect(classifyTap({ maxFingers: 2, duration: 900, maxMove: 4 })).toBe('hold');
    expect(classifyTap({ maxFingers: 2, duration: 4000, maxMove: 4 })).toBeNull();
    expect(classifyTap({ maxFingers: 2, duration: 900, maxMove: 40 })).toBeNull();
    expect(classifyTap({ maxFingers: 3, duration: 900, maxMove: 4 })).toBeNull();
  });

  it('stops finger drawing once a pen has been used', () => {
    expect(touchDraws(false)).toBe(true);
    expect(touchDraws(true)).toBe(false);
  });
});

describe('latency statistics', () => {
  it('computes nearest-rank median, p95 and max', () => {
    const samples = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(latencyStats(samples)).toEqual({
      count: 100,
      median: 50,
      p95: 95,
      max: 100,
    });
    expect(percentile([], 0.5)).toBe(0);
  });

  it('keeps a bounded window and skips invalid samples', () => {
    const m = new LatencyMeter(3);
    [5, Number.NaN, -1, 6, 7, 8].forEach((x) => m.add(x));
    expect(m.stats()).toEqual({ count: 3, median: 7, p95: 8, max: 8 });
  });
});

describe('drawing validation (backup files)', () => {
  it('accepts a valid drawing and rejects broken strokes', () => {
    const d = addStroke(blank(), stroke('a'));
    expect(isDrawing(d)).toBe(true);
    expect(isDrawing(withStrokes([{ ...stroke('b'), color: 'red' }]))).toBe(false);
    expect(isDrawing(withStrokes([{ ...stroke('b'), points: [] }]))).toBe(false);
    expect(isDrawing(withStrokes([stroke('c', [{ x: 0, y: 0, p: 2, t: 0 }])]))).toBe(false);
    expect(isDrawing({ ...d, width: 0 })).toBe(false);
  });

  it('accepts a Layer 0 split tree and rejects broken ones', () => {
    const layer0 = {
      margin: 90,
      gutter: 40,
      root: {
        kind: 'split',
        id: 's',
        cut: { id: 'c', kind: 'line', a: { x: 0, y: 1000 }, b: { x: 2100, y: 1000 } },
        inside: { kind: 'panel', id: 'p1', sceneId: 'scene-1' },
        outside: { kind: 'panel', id: 'p2' },
      },
    };
    const d = { ...withStrokes([{ ...stroke('a'), panelId: 'p1' }]), layer0 };
    expect(isDrawing(d)).toBe(true);
    expect(isDrawing({ ...d, layer0: { ...layer0, gutter: 500 } })).toBe(false);
    expect(isDrawing({ ...d, layer0: { ...layer0, root: { ...layer0.root, cut: { id: 'c', kind: 'arc', a: { x: 0, y: 0 }, b: { x: 1, y: 1 } } } } })).toBe(false);
    expect(isDrawing({ ...d, layer0: { ...layer0, root: { kind: 'split', id: 's' } } })).toBe(false);
    expect(isDrawing(withStrokes([{ ...stroke('a'), panelId: 3 } as never]))).toBe(false);
  });
});

describe('floating pill placement', () => {
  it('reads a stored placement, clamps it, and falls back to the default', () => {
    expect(parsePill('{"side":"left","y":0.3}')).toEqual({
      side: 'left',
      y: 0.3,
    });
    expect(parsePill('{"side":"left","y":5}')).toEqual({
      side: 'left',
      y: 1 - PILL_EDGE,
    });
    expect(parsePill('{"side":"up","y":0.3}')).toEqual(DEFAULT_PILL);
    expect(parsePill('nope')).toEqual(DEFAULT_PILL);
    expect(parsePill(null)).toEqual(DEFAULT_PILL);
  });
});
