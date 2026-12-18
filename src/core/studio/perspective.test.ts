import { describe, expect, it } from 'vitest';
import { activeLayer } from './layers';
import {
  GRID_PREFIX,
  HORIZON_COLOR,
  PERSPECTIVE_LAYER_ID,
  applyGrid,
  clearGrid,
  detectPerspective,
  guideOf,
  openPerspectiveLayer,
  detectAreas,
  pagePerspective,
  perspectiveGrid,
  snapToPerspective,
  type Perspective,
} from './perspective';
import { nodeShapes, type Layer0 } from './panels';
import { emptyDrawing, type Drawing, type Stroke } from './types';
import type { Vec } from './view';

const page = { width: 2100, height: 2970 };
let n = 0;
const id = () => `s${++n}`;

/** A hand-drawn-ish straight stroke from a to b (a slight wobble). */
const seg = (a: Vec, b: Vec): Stroke => {
  const points = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const wobble = Math.sin(i) * 0.8;
    points.push({ x: a.x + (b.x - a.x) * t + wobble, y: a.y + (b.y - a.y) * t - wobble, p: 1, t: i });
  }
  return { id: id(), tool: 'brush', color: '#16161a', size: 4, pressure: false, points };
};
/** A guide from `from`, a stretch of the way toward `vp`. */
const toward = (from: Vec, vp: Vec, share = 0.5) => seg(from, { x: from.x + (vp.x - from.x) * share, y: from.y + (vp.y - from.y) * share });
const near = (a: Vec, b: Vec, tol: number) => Math.hypot(a.x - b.x, a.y - b.y) < tol;
const finitePoints = (p: Perspective) => p.points.flatMap((v) => (v.finite ? [v.at] : []));

describe('reading guide lines', () => {
  it('takes straight strokes and skips curves and short marks', () => {
    expect(guideOf(seg({ x: 0, y: 0 }, { x: 300, y: 100 }), 50)?.length).toBeGreaterThan(300);
    const arc: Stroke = { ...seg({ x: 0, y: 0 }, { x: 1, y: 1 }), points: [] };
    for (let i = 0; i <= 20; i++) arc.points.push({ x: Math.cos(i / 10) * 300, y: Math.sin(i / 10) * 300, p: 1, t: i });
    expect(guideOf(arc, 50)).toBeNull();
    expect(guideOf(seg({ x: 0, y: 0 }, { x: 20, y: 0 }), 50)).toBeNull();
  });
});

describe('detecting the kind of perspective', () => {
  it('needs at least two lines', () => {
    expect(detectPerspective([seg({ x: 0, y: 0 }, { x: 500, y: 0 })], page)).toMatchObject({ ok: false, reason: 'few' });
  });

  it('says so when every line is parallel', () => {
    const r = detectPerspective([seg({ x: 100, y: 100 }, { x: 900, y: 300 }), seg({ x: 100, y: 600 }, { x: 900, y: 800 })], page);
    expect(r).toMatchObject({ ok: false, reason: 'parallel' });
  });

  it('finds 1-point perspective (a corridor)', () => {
    const vp = { x: 1050, y: 1200 };
    const r = detectPerspective(
      [
        toward({ x: 100, y: 2800 }, vp),
        toward({ x: 2000, y: 2800 }, vp),
        toward({ x: 100, y: 100 }, vp),
        toward({ x: 2000, y: 200 }, vp),
        seg({ x: 300, y: 2500 }, { x: 1800, y: 2500 }),
        seg({ x: 300, y: 2200 }, { x: 1800, y: 2200 }),
      ],
      page,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.perspective.kind).toBe('one');
    expect(near(finitePoints(r.perspective)[0]!, vp, 15)).toBe(true);
  });

  const left = { x: -800, y: 1100 };
  const right = { x: 3200, y: 1100 };
  const twoPoint = () => [
    toward({ x: 1000, y: 600 }, left, 0.4),
    toward({ x: 1000, y: 2000 }, left, 0.4),
    toward({ x: 1000, y: 1500 }, left, 0.3),
    toward({ x: 1000, y: 600 }, right, 0.4),
    toward({ x: 1000, y: 2000 }, right, 0.4),
  ];

  it('finds 2-point perspective (the corner of a building) and its horizon', () => {
    const r = detectPerspective([...twoPoint(), seg({ x: 1000, y: 600 }, { x: 1000, y: 2000 }), seg({ x: 1400, y: 700 }, { x: 1400, y: 1900 })], page);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.perspective.kind).toBe('two');
    const [a, b] = finitePoints(r.perspective);
    expect(near(a!, left, 40)).toBe(true);
    expect(near(b!, right, 40)).toBe(true);
    expect(Math.abs(r.perspective.horizon.at.y - 1100)).toBeLessThan(30);
    expect(Math.abs(r.perspective.horizon.dir.y)).toBeLessThan(0.02);
  });

  it('finds 3-point perspective when the verticals meet too (a tall building from below)', () => {
    const up = { x: 1050, y: -4000 };
    const r = detectPerspective(
      [...twoPoint(), toward({ x: 800, y: 2600 }, up, 0.3), toward({ x: 1300, y: 2600 }, up, 0.3), toward({ x: 1050, y: 2800 }, up, 0.3)],
      page,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.perspective.kind).toBe('three');
    expect(finitePoints(r.perspective).some((p) => near(p, up, 200))).toBe(true);
  });

  it('finds the point when the lines are drawn all the way to it (a road)', () => {
    const vp = { x: 900, y: 1300 };
    const r = detectPerspective([seg({ x: 200, y: 2900 }, vp), seg({ x: 1700, y: 2900 }, vp)], page);
    expect(r.ok && r.perspective.kind).toBe('one');
    if (r.ok) expect(near(finitePoints(r.perspective)[0]!, vp, 15)).toBe(true);
  });

  it('needs only two lines toward each point for 2-point perspective', () => {
    const r = detectPerspective(
      [
        toward({ x: 1000, y: 600 }, left, 0.4),
        toward({ x: 1000, y: 2000 }, left, 0.4),
        toward({ x: 1000, y: 600 }, right, 0.4),
        toward({ x: 1000, y: 2000 }, right, 0.4),
        seg({ x: 1000, y: 600 }, { x: 1000, y: 2000 }),
      ],
      page,
    );
    expect(r.ok && r.perspective.kind).toBe('two');
    if (!r.ok) return;
    const [a, b] = finitePoints(r.perspective);
    expect(near(a!, left, 40) && near(b!, right, 40)).toBe(true);
  });

  it('ignores the grid it drew before', () => {
    const vp = { x: 1050, y: 1200 };
    const guides = [toward({ x: 100, y: 2800 }, vp), toward({ x: 2000, y: 2800 }, vp)];
    const first = detectPerspective(guides, page);
    if (!first.ok) throw new Error('expected a perspective');
    const grid = perspectiveGrid(first.perspective, page, id);
    expect(detectPerspective([...grid, ...guides], page)).toMatchObject({ ok: true, guides: 2 });
  });
});

describe('the grid', () => {
  const p: Perspective = {
    kind: 'two',
    points: [
      { finite: true, at: { x: -800, y: 1100 }, lines: 2 },
      { finite: true, at: { x: 3200, y: 1100 }, lines: 2 },
    ],
    horizon: { at: { x: -800, y: 1100 }, dir: { x: 1, y: 0 } },
  };
  const grid = perspectiveGrid(p, page, id);

  it('stays on the page, marks its strokes, and draws the horizon', () => {
    expect(grid.length).toBeGreaterThan(40);
    expect(grid.every((s) => s.id.startsWith(GRID_PREFIX))).toBe(true);
    for (const s of grid)
      for (const q of s.points) {
        expect(q.x).toBeGreaterThanOrEqual(-0.01);
        expect(q.x).toBeLessThanOrEqual(page.width + 0.01);
        expect(q.y).toBeGreaterThanOrEqual(-0.01);
        expect(q.y).toBeLessThanOrEqual(page.height + 0.01);
      }
    const horizon = grid.filter((s) => s.color === HORIZON_COLOR);
    expect(horizon).toHaveLength(1);
    expect(horizon[0]!.points.every((q) => Math.abs(q.y - 1100) < 0.01)).toBe(true);
  });

  it('makes straight lines follow it', () => {
    const from = { x: 1000, y: 600 };
    const end = snapToPerspective(p, from, { x: 1500, y: 640 });
    // On the line toward the right point.
    const d = { x: 3200 - from.x, y: 1100 - from.y };
    const cross = (end.x - from.x) * d.y - (end.y - from.y) * d.x;
    expect(Math.abs(cross) / Math.hypot(d.x, d.y)).toBeLessThan(0.01);
    // Nearly vertical drags become vertical.
    expect(snapToPerspective(p, from, { x: 1010, y: 1500 }).x).toBeCloseTo(1000);
  });
});

describe('the perspective layer', () => {
  const base = emptyDrawing('Capa 1', page);

  it('is added at the bottom and becomes the layer to draw on', () => {
    const d = openPerspectiveLayer(base, 'Perspectiva');
    expect(d.layers[0]!.id).toBe(PERSPECTIVE_LAYER_ID);
    expect(activeLayer(d).id).toBe(PERSPECTIVE_LAYER_ID);
    expect(activeLayer(d).opacity).toBeCloseTo(0.6);
    expect(openPerspectiveLayer(d, 'Perspectiva').layers).toHaveLength(2);
  });

  it('replaces its grid on each detection and keeps the guides', () => {
    const vp = { x: 1050, y: 1200 };
    let d: Drawing = openPerspectiveLayer(base, 'Perspectiva');
    const guides = [toward({ x: 100, y: 2800 }, vp), toward({ x: 2000, y: 2800 }, vp)];
    d = { ...d, layers: d.layers.map((l) => (l.id === PERSPECTIVE_LAYER_ID ? { ...l, strokes: guides } : l)) };
    const p = pagePerspective(d);
    expect(p?.kind).toBe('one');
    const once = applyGrid(d, id);
    const twice = applyGrid(once, id);
    expect(activeLayer(twice).strokes.length).toBe(activeLayer(once).strokes.length);
    expect(activeLayer(clearGrid(twice)).strokes).toEqual(guides);
  });
});

describe('a perspective for each panel', () => {
  // Two panels, one above the other.
  const layer0: Layer0 = {
    margin: 90,
    gutter: 40,
    root: {
      kind: 'split',
      id: 'split',
      cut: { id: 'cut', kind: 'line', a: { x: 0, y: 1485 }, b: { x: 2100, y: 1485 } },
      inside: { kind: 'panel', id: 'p1' },
      outside: { kind: 'panel', id: 'p2' },
    },
  };
  const shapes = nodeShapes(layer0, page);
  const topId = shapes.get('p1')!.every((p) => p.y <= 1485) ? 'p1' : 'p2';
  const bottomId = topId === 'p1' ? 'p2' : 'p1';
  const inPanel = (s: Stroke, panelId: string): Stroke => ({ ...s, panelId });

  it('reads each panel on its own and draws each grid inside its panel', () => {
    const top = { x: 600, y: 700 };
    const bottom = { x: 1600, y: 2300 };
    let d: Drawing = { ...openPerspectiveLayer(emptyDrawing('Capa 1', page), 'Perspectiva'), layer0 };
    const guides = [
      inPanel(seg({ x: 150, y: 1350 }, top), topId),
      inPanel(seg({ x: 1900, y: 1350 }, top), topId),
      inPanel(seg({ x: 200, y: 2850 }, bottom), bottomId),
      inPanel(seg({ x: 300, y: 1600 }, bottom), bottomId),
    ];
    d = { ...d, layers: d.layers.map((l) => (l.id === PERSPECTIVE_LAYER_ID ? { ...l, strokes: guides } : l)) };
    expect(detectAreas(d)).toHaveLength(2);
    expect(near(finitePoints(pagePerspective(d, topId)!)[0]!, top, 20)).toBe(true);
    expect(near(finitePoints(pagePerspective(d, bottomId)!)[0]!, bottom, 20)).toBe(true);
    const grid = activeLayer(applyGrid(d, id)).strokes.filter((s) => s.id.startsWith(GRID_PREFIX));
    expect(grid.some((s) => s.panelId === topId)).toBe(true);
    expect(grid.some((s) => s.panelId === bottomId)).toBe(true);
    expect(grid.every((s) => s.panelId === topId || s.panelId === bottomId)).toBe(true);
    // The top panel's grid stays inside the top panel's bounds.
    expect(grid.filter((s) => s.panelId === topId).every((s) => s.points.every((p) => p.y <= 1490))).toBe(true);
  });

  it('lets a panel without guides follow the page', () => {
    const vp = { x: 1050, y: 1200 };
    let d: Drawing = { ...openPerspectiveLayer(emptyDrawing('Capa 1', page), 'Perspectiva'), layer0 };
    d = { ...d, layers: d.layers.map((l) => (l.id === PERSPECTIVE_LAYER_ID ? { ...l, strokes: [toward({ x: 100, y: 2800 }, vp), toward({ x: 2000, y: 2800 }, vp)] } : l)) };
    expect(pagePerspective(d, topId)?.kind).toBe('one');
  });
});
