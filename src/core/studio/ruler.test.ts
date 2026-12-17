import { describe, expect, it } from 'vitest';
import {
  defaultRuler,
  distanceTo,
  dragRuler,
  fromLocal,
  gripAt,
  partAt,
  pinchRuler,
  setAngleDegrees,
  shownDegrees,
  snapAngle,
  snapToRuler,
  toLocal,
  withKind,
  type Ruler,
} from './ruler';

const page = { width: 1000, height: 1400 };
const deg = (d: number) => (d * Math.PI) / 180;

describe('straight ruler', () => {
  const r = setAngleDegrees(defaultRuler('straight', page), 45);

  it('converts to and from its own frame', () => {
    const p = { x: 123, y: 456 };
    const back = fromLocal(r, toLocal(r, p));
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
  });

  it('pulls a stroke near it onto a parallel line, keeping where it started', () => {
    const start = fromLocal(r, { x: 0, y: 10 });
    const grip = gripAt(r, start, 30);
    expect(grip).toBeCloseTo(10);
    const wobbly = fromLocal(r, { x: 200, y: 25 });
    const snapped = snapToRuler(r, grip!, wobbly);
    const q = toLocal(r, snapped);
    expect(q.x).toBeCloseTo(200);
    expect(q.y).toBeCloseTo(10);
  });

  it('leaves strokes that start far away alone', () => {
    expect(gripAt(r, fromLocal(r, { x: 0, y: 80 }), 30)).toBeNull();
  });

  it('shows its turn in degrees from 0 to 179', () => {
    expect(shownDegrees(r)).toBe(45);
    expect(shownDegrees(setAngleDegrees(r, 225))).toBe(45);
    expect(shownDegrees(setAngleDegrees(r, -45))).toBe(135);
  });
});

describe('circle and oval rulers', () => {
  it('pulls a point onto the circle', () => {
    const c = defaultRuler('circle', page);
    const grip = gripAt(c, { x: c.cx + c.rx + 5, y: c.cy }, 20)!;
    expect(grip).toBeCloseTo((c.rx + 5) / c.rx);
    const p = snapToRuler(c, grip, { x: c.cx, y: c.cy - 50 });
    expect(Math.hypot(p.x - c.cx, p.y - c.cy)).toBeCloseTo(c.rx + 5);
  });

  it('pulls a point onto a turned oval', () => {
    const o: Ruler = { ...defaultRuler('ellipse', page), angle: deg(30) };
    const onEdge = fromLocal(o, { x: 0, y: o.ry });
    expect(distanceTo(o, onEdge)).toBeCloseTo(0);
    const grip = gripAt(o, onEdge, 5)!;
    expect(grip).toBeCloseTo(1);
    for (const p of [
      { x: 10, y: 20 },
      { x: 900, y: 100 },
      { x: 500, y: 1300 },
    ]) {
      const q = toLocal(o, snapToRuler(o, grip, p));
      expect((q.x / o.rx) ** 2 + (q.y / o.ry) ** 2).toBeCloseTo(1);
    }
  });

  it('keeps radii sensible when switching kinds', () => {
    const o = withKind(defaultRuler('ellipse', page), 'circle');
    expect(o.rx).toBe(o.ry);
    const s = withKind(o, 'ellipse');
    expect(s.ry).toBeLessThan(s.rx);
  });
});

describe('moving the ruler', () => {
  it('snaps turns to 15° steps when close', () => {
    expect(snapAngle(deg(44))).toBeCloseTo(deg(45));
    expect(snapAngle(deg(40))).toBeCloseTo(deg(40));
  });

  it('finds handles, and the edge only for a finger', () => {
    const r = defaultRuler('straight', page);
    expect(partAt(r, { x: r.cx, y: r.cy }, 20, false)).toBe('centre');
    expect(partAt(r, { x: r.cx + r.rx, y: r.cy + 3 }, 20, false)).toBe('end');
    expect(partAt(r, { x: r.cx + 100, y: r.cy + 5 }, 20, false)).toBeNull();
    expect(partAt(r, { x: r.cx + 100, y: r.cy + 5 }, 20, true)).toBe('body');
    expect(partAt(r, { x: r.cx + 100, y: r.cy + 80 }, 20, true)).toBeNull();
  });

  it('moves, turns and resizes with handles', () => {
    const r = defaultRuler('circle', page);
    const moved = dragRuler(r, 'body', { x: 0, y: 0 }, { x: 10, y: -5 });
    expect([moved.cx, moved.cy]).toEqual([r.cx + 10, r.cy - 5]);
    const grown = dragRuler(r, 'rx', { x: 0, y: 0 }, { x: r.cx, y: r.cy + 200 });
    expect(grown.rx).toBeCloseTo(200);
    expect(grown.ry).toBeCloseTo(200);
    expect(grown.angle).toBeCloseTo(deg(90));
    const line = dragRuler(defaultRuler('straight', page), 'endB', { x: 0, y: 0 }, { x: r.cx - 100, y: r.cy - 100 });
    expect(shownDegrees(line)).toBe(45);
  });

  it('follows two fingers, turning and growing', () => {
    const r = defaultRuler('ellipse', page);
    const a: [{ x: number; y: number }, { x: number; y: number }] = [
      { x: r.cx - 50, y: r.cy },
      { x: r.cx + 50, y: r.cy },
    ];
    const b: typeof a = [
      { x: r.cx, y: r.cy - 100 },
      { x: r.cx, y: r.cy + 100 },
    ];
    const next = pinchRuler(r, a, b);
    expect(next.cx).toBeCloseTo(r.cx);
    expect(next.cy).toBeCloseTo(r.cy);
    expect(next.angle).toBeCloseTo(deg(90));
    expect(next.rx).toBeCloseTo(r.rx * 2);
    const straight = pinchRuler(defaultRuler('straight', page), a, b);
    expect(straight.rx).toBeCloseTo(defaultRuler('straight', page).rx);
  });
});
