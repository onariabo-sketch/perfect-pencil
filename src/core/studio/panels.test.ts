import { describe, expect, it } from 'vitest';
import {
  applyCut,
  area,
  clipByCut,
  cutsOf,
  DEFAULT_MARGIN,
  emptyLayer0,
  inset,
  layoutPanels,
  leaves,
  moveCutHandle,
  nodeShapes,
  panelAt,
  readingOrder,
  recognizeCut,
  removePanel,
  setGutter,
  setPanelScene,
  type Cut,
  type Layer0,
} from './panels';
import type { Vec } from './view';

const PAGE = { width: 2100, height: 2970 };
const M = DEFAULT_MARGIN;
const ROOT_AREA = (PAGE.width - 2 * M) * (PAGE.height - 2 * M);

let counter = 0;
const newId = () => `n${++counter}`;
const fresh = (): Layer0 => {
  counter = 0;
  return emptyLayer0('root');
};

/** Samples along a segment, with an optional sideways wobble like a hand-drawn line. */
function along(a: Vec, b: Vec, n = 40, wobble = 0): Vec[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = -(b.y - a.y) / len;
  const ny = (b.x - a.x) / len;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const w = wobble * Math.sin(i * 1.7);
    return { x: a.x + (b.x - a.x) * t + nx * w, y: a.y + (b.y - a.y) * t + ny * w };
  });
}

function arcPoints(c: Vec, r: number, from: number, to: number, n = 40): Vec[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) };
  });
}

/** Recognises the stroke and applies it, failing the test if either step refuses. */
function cut(layer: Layer0, stroke: Vec[]): Layer0 {
  const r = recognizeCut(stroke, 20);
  if (!r.ok) throw new Error(`not recognised: ${r.reason}`);
  const c: Cut = r.kind === 'line' ? { id: newId(), kind: 'line', a: r.a, b: r.b } : { id: newId(), ...r, kind: 'arc' };
  const next = applyCut(layer, PAGE, c, stroke, newId);
  if (!next) throw new Error('cut refused');
  return next;
}

const hLine = (y: number, x0 = 60, x1 = 2040) => along({ x: x0, y }, { x: x1, y }, 40, 6);
const vLine = (x: number, y0: number, y1: number) => along({ x, y: y0 }, { x, y: y1 }, 40, 6);

const totalArea = (layer: Layer0) => {
  const shapes = nodeShapes(layer, PAGE);
  return leaves(layer.root).reduce((s, l) => s + area(shapes.get(l.id) ?? []), 0);
};

describe('recognizeCut', () => {
  it('reads a wobbly hand-drawn stroke as a straight line', () => {
    const r = recognizeCut(along({ x: 100, y: 500 }, { x: 1900, y: 620 }, 60, 12), 20);
    expect(r).toMatchObject({ ok: true, kind: 'line' });
  });

  it('reads a semicircle as an arc through its ends', () => {
    const r = recognizeCut(arcPoints({ x: 1000, y: 1500 }, 400, Math.PI, 2 * Math.PI), 20);
    expect(r.ok && r.kind).toBe('arc');
    if (r.ok && r.kind === 'arc') {
      expect(r.a.x).toBeCloseTo(600, 0);
      expect(r.b.x).toBeCloseTo(1400, 0);
      expect(r.m.y).toBeCloseTo(1100, 0);
    }
  });

  it('refuses scribbles and taps', () => {
    const zigzag = Array.from({ length: 30 }, (_, i) => ({ x: i * 40, y: i % 2 ? 0 : 300 }));
    expect(recognizeCut(zigzag, 20)).toEqual({ ok: false, reason: 'shape' });
    expect(recognizeCut([{ x: 0, y: 0 }, { x: 3, y: 2 }], 20)).toEqual({ ok: false, reason: 'short' });
  });
});

describe('page layouts', () => {
  it('makes 3 stacked panels from two horizontal cuts', () => {
    let l = fresh();
    l = cut(l, hLine(1000));
    l = cut(l, hLine(2000));
    const panels = layoutPanels(l, PAGE, 'rtl');
    expect(panels).toHaveLength(3);
    expect(totalArea(l)).toBeCloseTo(ROOT_AREA, -2);
    const tops = panels.map((p) => Math.min(...p.outline.map((v) => v.y)));
    expect(tops).toEqual([M, expect.closeTo(1000, 0), expect.closeTo(2000, 0)]);
  });

  it('makes 4 panels when one vertical stroke crosses both halves (manga order)', () => {
    let l = fresh();
    l = cut(l, hLine(1485));
    l = cut(l, vLine(1050, 60, 2910));
    const panels = layoutPanels(l, PAGE, 'rtl');
    expect(panels).toHaveLength(4);
    const where = panels.map((p) => {
      const xs = p.outline.map((v) => v.x);
      const ys = p.outline.map((v) => v.y);
      return `${Math.min(...ys) < 1000 ? 'top' : 'bottom'}-${Math.min(...xs) > 1000 ? 'right' : 'left'}`;
    });
    expect(where).toEqual(['top-right', 'top-left', 'bottom-right', 'bottom-left']);
    // One gesture, one cut shared by both splits.
    expect(cutsOf(l)).toHaveLength(2);
  });

  it('makes 6 panels (3 rows of 2) and numbers them for both directions', () => {
    let l = fresh();
    l = cut(l, hLine(1020));
    l = cut(l, hLine(1950));
    for (const [y0, y1] of [
      [150, 950],
      [1100, 1900],
      [2050, 2850],
    ] as const) {
      l = cut(l, vLine(1050, y0, y1));
    }
    const rtl = layoutPanels(l, PAGE, 'rtl');
    const ltr = layoutPanels(l, PAGE, 'ltr');
    expect(rtl).toHaveLength(6);
    const side = (p: { outline: Vec[] }) => (Math.min(...p.outline.map((v) => v.x)) > 1000 ? 'R' : 'L');
    expect(rtl.map(side).join('')).toBe('RLRLRL');
    expect(ltr.map(side).join('')).toBe('LRLRLR');
    expect(totalArea(l)).toBeCloseTo(ROOT_AREA, -2);
  });

  it('splits along a dynamic diagonal', () => {
    let l = fresh();
    l = cut(l, along({ x: 60, y: 1200 }, { x: 2040, y: 1700 }, 50, 8));
    const panels = layoutPanels(l, PAGE, 'ltr');
    expect(panels).toHaveLength(2);
    // The upper panel is a trapezoid: its bottom edge runs from ~1207 at the left margin to ~1692 at the right.
    const upper = panels[0]!;
    const w = PAGE.width - 2 * M;
    const yl = 1200 + (500 * (M - 60)) / 1980;
    const yr = 1200 + (500 * (PAGE.width - M - 60)) / 1980;
    expect(area(upper.outline)).toBeCloseTo((w * (yl - M + (yr - M))) / 2, -3);
    expect(totalArea(l)).toBeCloseTo(ROOT_AREA, -2);
    // Each half of a diagonal is its own row, upper first, in both directions.
    expect(layoutPanels(l, PAGE, 'rtl')[0]!.id).toBe(upper.id);
  });

  it('keeps a tilted panel tilted, with the gutter measured square to each side', () => {
    let l = fresh();
    l = cut(l, along({ x: 60, y: 800 }, { x: 2040, y: 1000 }, 40));
    l = cut(l, along({ x: 60, y: 1900 }, { x: 2040, y: 2100 }, 40));
    // A slanted divider inside the middle band.
    l = cut(l, along({ x: 900, y: 1000 }, { x: 1200, y: 1950 }, 40));
    const panels = layoutPanels(l, PAGE, 'ltr');
    // Three bands, the middle one split in two.
    expect(panels).toHaveLength(4);
    const middle = panels.filter((p) => {
      const ys = p.outline.map((v) => v.y);
      return Math.min(...ys) > 700 && Math.max(...ys) < 2200;
    });
    expect(middle).toHaveLength(2);
    for (const p of middle) {
      expect(p.outline).toHaveLength(4);
      expect(p.inner).toHaveLength(4);
      // Every inner corner sits exactly half a gutter inside both outline edges that meet there.
      for (let i = 0; i < 4; i++) {
        const q = p.inner[i]!;
        const edges: [Vec, Vec][] = [
          [p.outline[(i + 3) % 4]!, p.outline[i]!],
          [p.outline[i]!, p.outline[(i + 1) % 4]!],
        ];
        for (const [a, b] of edges) {
          const d = Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y);
          expect(d).toBeCloseTo(l.gutter / 2, 6);
        }
      }
    }
  });

  it('keeps the gutter on an arc that ends just short of the page margin', () => {
    let l = fresh();
    l = cut(l, hLine(1485));
    l = cut(l, vLine(1050, 60, 2910));
    // Ends one unit above the margin edge: leaves tiny edges where arc and side meet.
    const c = { x: 549, y: PAGE.height - M - 1 };
    l = cut(l, arcPoints(c, 350, Math.PI, 2 * Math.PI, 60));
    const panels = layoutPanels(l, PAGE, 'rtl');
    expect(panels).toHaveLength(5);
    for (const p of panels) expect(p.inner.length).toBeGreaterThanOrEqual(3);
  });

  it('cuts a round panel out of the bottom with a semicircle', () => {
    let l = fresh();
    const c = { x: 1050, y: PAGE.height - M };
    l = cut(l, arcPoints(c, 500, Math.PI, 2 * Math.PI, 60));
    const panels = layoutPanels(l, PAGE, 'ltr');
    expect(panels).toHaveLength(2);
    const round = panels.find((p) => Math.min(...p.outline.map((v) => v.y)) > 2000)!;
    expect(area(round.outline) / ((Math.PI * 500 * 500) / 2)).toBeCloseTo(1, 2);
    // Both sides of the arc keep a visible inner shape after the gutter.
    for (const p of panels) expect(area(p.inner)).toBeGreaterThan(area(p.outline) * 0.8);
    expect(totalArea(l)).toBeCloseTo(ROOT_AREA, -3);
  });
});

describe('editing panels', () => {
  it('refuses a cut that would only shave a sliver', () => {
    const l = fresh();
    const stroke = hLine(110);
    const r = recognizeCut(stroke, 20);
    expect(r.ok).toBe(true);
    if (r.ok && r.kind === 'line') {
      expect(applyCut(l, PAGE, { id: 'c', kind: 'line', a: r.a, b: r.b }, stroke, newId)).toBeNull();
    }
  });

  it('removing a panel merges it back into its neighbour', () => {
    let l = fresh();
    l = cut(l, hLine(1000));
    l = cut(l, hLine(2000));
    const panels = layoutPanels(l, PAGE, 'ltr');
    const merged = removePanel(l, panels[2]!.id);
    expect(leaves(merged.root)).toHaveLength(2);
    const back = removePanel(merged, layoutPanels(merged, PAGE, 'ltr')[1]!.id);
    expect(leaves(back.root)).toHaveLength(1);
    expect(totalArea(back)).toBeCloseTo(ROOT_AREA, -2);
  });

  it('moving a cut handle reshapes both neighbours', () => {
    let l = fresh();
    l = cut(l, hLine(1000));
    const [c] = cutsOf(l);
    const moved = moveCutHandle(l, c!.id, 'b', { x: 2040, y: 1600 });
    const [top, bottom] = layoutPanels(moved, PAGE, 'ltr');
    const before = layoutPanels(l, PAGE, 'ltr');
    expect(area(top!.outline)).toBeGreaterThan(area(before[0]!.outline));
    expect(area(bottom!.outline)).toBeLessThan(area(before[1]!.outline));
    expect(totalArea(moved)).toBeCloseTo(ROOT_AREA, -2);
  });

  it('gutter shrinks each panel by half the gap on every side', () => {
    let l = fresh();
    l = setGutter(cut(l, hLine(1000)), 60);
    const top = layoutPanels(l, PAGE, 'ltr')[0]!;
    const xs = top.inner.map((v) => v.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(PAGE.width - 2 * M - 60, 6);
    expect(setGutter(l, 999).gutter).toBe(120);
    expect(setGutter(l, -5).gutter).toBe(0);
  });

  it('scenes stay on both halves when a panel is split, and can be changed', () => {
    let l = setPanelScene(fresh(), 'root', 'scene-a');
    l = cut(l, hLine(1000));
    expect(leaves(l.root).map((x) => x.sceneId)).toEqual(['scene-a', 'scene-a']);
    const first = leaves(l.root)[0]!.id;
    l = setPanelScene(l, first, undefined);
    expect(leaves(l.root).map((x) => x.sceneId)).toEqual([undefined, 'scene-a']);
  });

  it('finds the panel under a point', () => {
    let l = fresh();
    l = cut(l, hLine(1000));
    const panels = layoutPanels(l, PAGE, 'ltr');
    expect(panelAt(panels, { x: 500, y: 500 })?.number).toBe(1);
    expect(panelAt(panels, { x: 500, y: 1500 })?.number).toBe(2);
    expect(panelAt(panels, { x: 10, y: 10 })).toBeUndefined();
  });
});

describe('geometry helpers', () => {
  it('clips a square by a line into two halves', () => {
    const sq = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    const c: Cut = { id: 'c', kind: 'line', a: { x: 0, y: 5 }, b: { x: 10, y: 5 } };
    expect(area(clipByCut(sq, c, 1))).toBeCloseTo(50);
    expect(area(clipByCut(sq, c, -1))).toBeCloseTo(50);
  });

  it('insets a square and gives up when the gutter is wider than the panel', () => {
    const sq = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(area(inset(sq, 1))).toBeCloseTo(64);
    expect(inset(sq, 6)).toEqual([]);
  });

  it('reads a tall right panel before the two stacked beside it in manga', () => {
    const rect = (x0: number, y0: number, x1: number, y1: number) => [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ];
    const order = readingOrder(
      [
        { id: 'tall', poly: rect(1000, 0, 2000, 2000) },
        { id: 'upper', poly: rect(0, 0, 1000, 1000) },
        { id: 'lower', poly: rect(0, 1000, 1000, 2000) },
      ],
      'rtl',
    );
    expect(order).toEqual(['tall', 'upper', 'lower']);
  });
});
