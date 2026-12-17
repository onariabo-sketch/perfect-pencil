import { describe, expect, it } from 'vitest';
import {
  BODIES,
  BODY_IDS,
  POSES,
  POSE_IDS,
  bmiOf,
  figureBounds,
  handlePoints,
  headShare,
  hitsFigure,
  isFigure,
  mirrorPose,
  flipFigure,
  newFigure,
  pinchFigure,
  poseToward,
  projectFigure,
  setHeight,
  setWeight,
  weightRange,
  wrap180,
  type Figure,
} from './mannequin';

const page = { width: 2100, height: 2970 };
const fig = (over: Partial<Figure> = {}): Figure => ({ ...newFigure('f1', 'meso', page), yaw: 0, pose: {}, ...over });
const width = (f: Figure) => {
  const b = figureBounds(f);
  return b.maxX - b.minX;
};
/** How much page the body covers (sum of its ellipses). */
const bulk = (f: Figure) => projectFigure(f).blobs.reduce((n, o) => n + o.a * o.b, 0);
const tall = (f: Figure) => {
  const b = figureBounds(f);
  return b.maxY - b.minY;
};

describe('mannequin bodies', () => {
  it('stands as tall as its height on the page', () => {
    const f = fig();
    // From the soles to the top of the head, within a few percent.
    expect(tall(f) / (f.height * f.scale)).toBeGreaterThan(0.95);
    expect(tall(f) / (f.height * f.scale)).toBeLessThan(1.06);
    const short = setHeight(f, 120);
    expect(tall(short)).toBeLessThan(tall(f) * 0.75);
  });

  it('has a bigger head for its size as a child', () => {
    expect(headShare(110)).toBeGreaterThan(headShare(175));
    expect(headShare(175)).toBeCloseTo(0.133, 2);
  });

  it('gets broader with weight, body type and bone frame', () => {
    const base = fig({ weight: 70 });
    expect(bulk(setWeight(base, 110))).toBeGreaterThan(bulk(base) * 1.2);
    expect(bulk(fig({ somatotype: 'endo' }))).toBeGreaterThan(bulk(fig({ somatotype: 'ecto' })) * 1.1);
    expect(bulk(fig({ frame: 'large' }))).toBeGreaterThan(bulk(fig({ frame: 'small' })) * 1.05);
  });

  it('keeps the weight inside what the height allows', () => {
    const [lo, hi] = weightRange(170);
    expect(lo).toBeGreaterThan(30);
    expect(hi).toBeLessThan(150);
    expect(setWeight(fig({ height: 170 }), 500).weight).toBe(hi);
    expect(setHeight(fig({ weight: 130 }), 120).weight).toBe(weightRange(120)[1]);
    expect(bmiOf({ height: 180, weight: 81 })).toBe(25);
  });

  it('every library body and pose is valid and draws', () => {
    for (const b of BODY_IDS) {
      const [lo, hi] = weightRange(BODIES[b].height);
      expect(BODIES[b].weight).toBeGreaterThanOrEqual(lo);
      expect(BODIES[b].weight).toBeLessThanOrEqual(hi);
      for (const p of POSE_IDS) {
        const f = { ...newFigure('x', b, page), pose: POSES[p] };
        expect(isFigure(f)).toBe(true);
        const { blobs } = projectFigure(f);
        expect(blobs.length).toBeGreaterThan(20);
        expect(blobs.every((o) => Number.isFinite(o.x + o.y + o.a + o.b + o.angle))).toBe(true);
        expect(figureBounds(f).minY).toBeGreaterThan(0);
      }
    }
  });
});

describe('mannequin view and posing', () => {
  it('sorts what is nearer the viewer last', () => {
    const { blobs } = projectFigure(fig({ yaw: 40 }));
    for (let i = 1; i < blobs.length; i++) expect(blobs[i]!.depth).toBeGreaterThanOrEqual(blobs[i - 1]!.depth);
  });

  it('turning shows the figure narrower from the side', () => {
    const front = fig({ somatotype: 'endo', weight: 95 });
    expect(width({ ...front, yaw: 90 })).toBeLessThan(width(front));
  });

  it('a handle dragged points that forearm at the finger', () => {
    const f = fig();
    const elbow = projectFigure(f).joints.lElbow;
    const target = { x: elbow.x + 300, y: elbow.y - 200 };
    const g = poseToward(f, 'lHand', target);
    const after = handlePoints(g).find((h) => h.id === 'lHand')!;
    const dir = (p: { x: number; y: number }) => Math.atan2(p.y - elbow.y, p.x - elbow.x);
    expect(Math.abs(dir(after) - dir(target))).toBeLessThan(0.02);
    // The rest of the body stays.
    expect(handlePoints(g).find((h) => h.id === 'rHand')).toEqual(handlePoints(f).find((h) => h.id === 'rHand'));
  });

  it('a raised arm stays at the same distance from the shoulder', () => {
    const f = fig();
    const shoulder = projectFigure(f).joints.lShoulder;
    const elbow = handlePoints(f).find((h) => h.id === 'lElbow')!;
    const r = Math.hypot(elbow.x - shoulder.x, elbow.y - shoulder.y);
    const g = poseToward(f, 'lElbow', { x: shoulder.x + 500, y: shoulder.y });
    const e2 = handlePoints(g).find((h) => h.id === 'lElbow')!;
    expect(Math.hypot(e2.x - shoulder.x, e2.y - shoulder.y)).toBeCloseTo(r, 0);
    expect(e2.y).toBeCloseTo(shoulder.y, 0);
  });

  it('two fingers move, scale and turn the figure', () => {
    const f = fig();
    const from: [{ x: number; y: number }, { x: number; y: number }] = [
      { x: 900, y: 1500 },
      { x: 1100, y: 1500 },
    ];
    const g = pinchFigure(f, from, [
      { x: 950, y: 1400 },
      { x: 1150, y: 1400 },
    ]);
    expect(g.x).toBeCloseTo(f.x + 50);
    expect(g.y).toBeCloseTo(f.y - 100);
    expect(g.scale).toBeCloseTo(f.scale);
    const bigger = pinchFigure(f, from, [
      { x: 800, y: 1500 },
      { x: 1200, y: 1500 },
    ]);
    expect(bigger.scale).toBeCloseTo(f.scale * 2);
    const turned = pinchFigure(f, from, [
      { x: 1000, y: 1400 },
      { x: 1000, y: 1600 },
    ]);
    expect(turned.yaw).toBeCloseTo(-90);
    expect(wrap180(270)).toBe(-90);
  });

  it('knows when a point is on the body', () => {
    const f = fig();
    expect(hitsFigure(f, { x: f.x, y: f.y })).toBe(true);
    expect(hitsFigure(f, { x: f.x + 800, y: f.y })).toBe(false);
  });

  it('mirrors a pose', () => {
    const m = mirrorPose(POSES.walk);
    expect(m.rHip).toEqual([POSES.walk.lHip![0], -0, -0]);
    expect(m.lShoulder![2]).toBe(-POSES.walk.rShoulder![2]);
  });

  it('flips front and back without moving the outline', () => {
    const f = { ...fig(), yaw: 30, pitch: 20, pose: { ...POSES.walk } };
    const g = flipFigure(f);
    expect(g.yaw).toBe(150);
    expect(g.pitch).toBe(-20);
    const a = projectFigure(f).joints;
    const b = projectFigure(g).joints;
    for (const k of Object.keys(a) as (keyof typeof a)[]) {
      const m = (k.startsWith('l') ? `r${k.slice(1)}` : k.startsWith('r') ? `l${k.slice(1)}` : k) as keyof typeof a;
      // The left arm now sits where the right one was, and the other way round.
      expect(Math.abs(a[k].x - b[m].x) + Math.abs(a[k].y - b[m].y)).toBeLessThan(0.5);
    }
    expect(flipFigure(g)).toEqual(f);
  });
});

describe('mannequin file checks', () => {
  it('rejects broken figures', () => {
    const f = fig();
    expect(isFigure(f)).toBe(true);
    expect(isFigure({ ...f, height: 400 })).toBe(false);
    expect(isFigure({ ...f, weight: 400 })).toBe(false);
    expect(isFigure({ ...f, somatotype: 'giant' })).toBe(false);
    expect(isFigure({ ...f, pose: { tail: [0, 0, 0] } })).toBe(false);
    expect(isFigure({ ...f, pose: { neck: [0, 0] } })).toBe(false);
    expect(isFigure({ ...f, scale: 0 })).toBe(false);
  });
});
