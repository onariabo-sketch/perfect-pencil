import { describe, expect, it } from 'vitest';
import { addFavorite, type Favorite } from './favorites';
import { newFigure, POSES, projectFigure, skeletonSegments, type Figure } from './mannequin';
import { figuresOf, openMannequinLayer, addFigure } from './mannequinLayer';
import { applyGrid, detectPerspective, openPerspectiveLayer, type Perspective } from './perspective';
import {
  FITTED_PREFIX,
  SKETCH_LAYER_ID,
  findSketches,
  fitSketch,
  fitSketches,
  mismatch,
  openSketchLayer,
  pitchFor,
  sketchUnlocked,
} from './sketchFit';
import { emptyDrawing, type Drawing, type Stroke } from './types';

const page = { width: 2100, height: 2970 };
let n = 0;
const favs: Favorite[] = addFavorite(addFavorite([], 'kenji', 'Kenji', newFigure('k', 'meso', page), 1), 'aiko', 'Aiko', newFigure('a', 'ecto', page), 2);
const kenji = favs[0]!;
const aiko = favs[1]!;

/** A stick-figure sketch of a figure, drawn with a colour. */
function stick(f: Figure, color: string): Stroke[] {
  return skeletonSegments(f).map(([a, b]) => ({
    id: `s${++n}`,
    tool: 'brush',
    color,
    size: 6,
    pressure: false,
    points: Array.from({ length: 6 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / 5, y: a.y + ((b.y - a.y) * i) / 5, p: 0.5, t: i })),
  }));
}

/**
 * Mean distance between the two figures' joints on the page. A stick figure
 * can't show front from back, so a fit seen from behind (left and right
 * swapped) counts as the same.
 */
const meanJointError = (a: Figure, b: Figure) => {
  const ja = projectFigure(a).joints;
  const jb = projectFigure(b).joints;
  const keys = Object.keys(ja) as (keyof typeof ja)[];
  const other = (k: string) => (k.startsWith('l') ? `r${k.slice(1)}` : k.startsWith('r') ? `l${k.slice(1)}` : k) as keyof typeof jb;
  const err = (swap: boolean) =>
    keys.reduce((s, k) => {
      const q = jb[swap ? other(k) : k];
      return s + Math.hypot(ja[k].x - q.x, ja[k].y - q.y);
    }, 0) / keys.length;
  return Math.min(err(false), err(true));
};

/** A two-point perspective with the horizon across the middle of the page. */
const twoPoint: Perspective = {
  kind: 'two',
  points: [
    { finite: true, at: { x: -800, y: 1200 }, lines: 2 },
    { finite: true, at: { x: 2900, y: 1200 }, lines: 2 },
    { finite: false, dir: { x: 0, y: 1 }, lines: 2 },
  ],
  horizon: { at: { x: 0, y: 1200 }, dir: { x: 1, y: 0 } },
};

/** A straight guide from `a` toward `b`. */
const line = (a: { x: number; y: number }, b: { x: number; y: number }): Stroke => ({
  id: `s${++n}`,
  tool: 'brush',
  color: '#16161a',
  size: 4,
  pressure: false,
  points: Array.from({ length: 21 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / 20, y: a.y + ((b.y - a.y) * i) / 20, p: 1, t: i })),
});

/** A page whose perspective was detected from guides toward two vanishing points and whose grid is drawn. */
function unlocked(): Drawing {
  let id = 0;
  const p = openPerspectiveLayer(emptyDrawing('Capa 1'), 'Perspectiva');
  const [left, right] = [twoPoint.points[0]!, twoPoint.points[1]!] as { at: { x: number; y: number } }[];
  const toward = (from: { x: number; y: number }, vp: { x: number; y: number }) =>
    line(from, { x: from.x + (vp.x - from.x) * 0.45, y: from.y + (vp.y - from.y) * 0.45 });
  const guides = [
    toward({ x: 1000, y: 600 }, left!.at),
    toward({ x: 1000, y: 2200 }, left!.at),
    toward({ x: 1100, y: 600 }, right!.at),
    toward({ x: 1100, y: 2200 }, right!.at),
    line({ x: 900, y: 500 }, { x: 900, y: 2300 }),
    line({ x: 1300, y: 500 }, { x: 1300, y: 2300 }),
  ];
  const withGuides = { ...p, layers: p.layers.map((l) => (l.id === 'perspective' ? { ...l, strokes: guides } : l)) };
  const found = detectPerspective(guides, page);
  if (!found.ok) throw new Error('test guides should give a perspective');
  return applyGrid(withGuides, found.perspective, () => `g${++id}`);
}

describe('sketch to mannequin', () => {
  it('unlocks only after the perspective grid is drawn', () => {
    expect(sketchUnlocked(emptyDrawing('Capa 1'))).toBe(false);
    expect(sketchUnlocked(openPerspectiveLayer(emptyDrawing('Capa 1'), 'Perspectiva'))).toBe(false);
  });

  it('opens the sketch layer above the mannequins and draws on it', () => {
    const d = openSketchLayer(openMannequinLayer(emptyDrawing('Capa 1'), 'Muñecos'), 'Boceto');
    const ids = d.layers.map((l) => l.id);
    expect(ids.indexOf(SKETCH_LAYER_ID)).toBe(ids.indexOf('mannequins') + 1);
    expect(d.activeLayerId).toBe(SKETCH_LAYER_ID);
  });

  it('tells sketches apart by colour and by place', () => {
    const a = { ...newFigure('a', 'meso', page), x: 500, scale: 4 };
    const b = { ...newFigure('b', 'meso', page), x: 1600, scale: 4 };
    const strokes = [...stick(a, kenji.color), ...stick(b, kenji.color), ...stick({ ...a, y: a.y + 1300 }, aiko.color)];
    const other: Stroke = { ...stick(a, '#123456')[0]!, id: 'other' };
    const found = findSketches([...strokes, other], favs, page);
    expect(found).toHaveLength(3);
    expect(found.filter((s) => s.favorite.id === 'kenji')).toHaveLength(2);
  });

  it('matches a stick figure closer than other poses', () => {
    const f = { ...newFigure('a', 'meso', page), yaw: 0, pose: POSES.walk };
    const [sk] = findSketches(stick(f, kenji.color), favs, page);
    const size = sk!.box.maxY - sk!.box.minY;
    expect(mismatch(f, sk!.points, size)).toBeLessThan(0.01);
    expect(mismatch({ ...f, pose: POSES.armsUp }, sk!.points, size)).toBeGreaterThan(0.03);
  });

  it.each(['walk', 'armsUp', 'run', 'action'] as const)('fits the mannequin to a %s sketch', (pose) => {
    const truth = { ...newFigure('t', 'meso', page), x: 1000, y: 1600, scale: 5, yaw: 25, pose: POSES[pose] };
    const [sk] = findSketches(stick(truth, kenji.color), favs, page);
    const fit = fitSketch(sk!, 'f', null, page);
    const height = truth.height * truth.scale;
    // Joints land, on average, within 6% of the figure's height of the sketch's.
    expect(meanJointError(fit, truth) / height).toBeLessThan(0.06);
    expect(fit.scale).toBeGreaterThan(truth.scale * 0.85);
    expect(fit.scale).toBeLessThan(truth.scale * 1.15);
  });

  it('takes the pitch from the horizon', () => {
    expect(pitchFor(twoPoint, { x: 1000, y: 2500 }, page)).toBeGreaterThan(10);
    expect(pitchFor(twoPoint, { x: 1000, y: 400 }, page)).toBeLessThan(-5);
    expect(pitchFor(null, { x: 1000, y: 2500 }, page)).toBe(0);
  });

  it('fits every sketch into the mannequin layer, replacing an earlier fit and keeping hand-placed figures', () => {
    let d = openSketchLayer(unlocked(), 'Boceto');
    expect(sketchUnlocked(d)).toBe(true);
    d = addFigure(openMannequinLayer(d, 'Muñecos'), newFigure('mine', 'child', page));
    const a = { ...newFigure('a', 'meso', page), x: 600, y: 1700, scale: 4, pose: POSES.walk };
    const b = { ...newFigure('b', 'ecto', page), x: 1500, y: 1700, scale: 4, pose: POSES.armsUp };
    d = { ...d, layers: d.layers.map((l) => (l.id === SKETCH_LAYER_ID ? { ...l, strokes: [...stick(a, kenji.color), ...stick(b, aiko.color)] } : l)) };
    const r = fitSketches(d, favs, 'Muñecos');
    expect(r.fitted.get('kenji')).toBe(1);
    expect(r.fitted.get('aiko')).toBe(1);
    const figs = figuresOf(r.drawing);
    expect(figs.map((f) => f.id).filter((id) => id.startsWith(FITTED_PREFIX))).toHaveLength(2);
    expect(figs.some((f) => f.id === 'mine')).toBe(true);
    // The body is the favourite's; the figure below the horizon is seen from above.
    const k = figs.find((f) => f.id.endsWith('kenji'))!;
    expect(k.height).toBe(kenji.height);
    expect(k.pitch).toBeGreaterThan(0);
    const again = fitSketches(r.drawing, favs, 'Muñecos');
    expect(figuresOf(again.drawing)).toHaveLength(3);
    expect(r.drawing.activeLayerId).toBe(SKETCH_LAYER_ID);
  }, 30_000);

  it('does nothing while locked', () => {
    const d = openSketchLayer(emptyDrawing('Capa 1'), 'Boceto');
    expect(fitSketches(d, favs, 'Muñecos').drawing).toBe(d);
  });
});
