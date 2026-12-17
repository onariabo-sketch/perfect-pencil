/**
 * Test sketches for «Boceto a muñeco»: a known mannequin drawn the way a
 * person might sketch it (stick figure, outline, shaded, with eraser fixes),
 * so the fit can be measured against the truth. Used by tests only.
 */
import { addFavorite, type Favorite } from './favorites';
import { newFigure, POSES, projectFigure, skeletonSegments, type Figure, type JointTurn, type Pose, type PoseId } from './mannequin';
import type { Stroke } from './types';

export const BENCH_PAGE = { width: 2100, height: 2970 };

/** Small seeded random numbers, so every run draws the same sketches. */
export function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function benchFavorite(): Favorite {
  return addFavorite([], 'bench', 'Bench', newFigure('b', 'meso', BENCH_PAGE), 1)[0]!;
}

type P = { x: number; y: number; p: number; t: number };
let n = 0;
const stroke = (color: string, points: P[], tool: Stroke['tool'] = 'brush', size = 6): Stroke => ({
  id: `b${n++}`,
  tool,
  color,
  size,
  pressure: false,
  points,
});

/** A wobbly hand-drawn line from a to b, overshooting a little. */
function line(a: { x: number; y: number }, b: { x: number; y: number }, r: () => number, wobble: number): P[] {
  const pts: P[] = [];
  const over = 0.04 + r() * 0.08;
  for (let i = 0; i <= 14; i++) {
    const t = -over + (i / 14) * (1 + 2 * over);
    pts.push({ x: a.x + (b.x - a.x) * t + (r() - 0.5) * wobble, y: a.y + (b.y - a.y) * t + (r() - 0.5) * wobble, p: 0.5, t: i });
  }
  return pts;
}

function ellipse(cx: number, cy: number, a: number, b: number, angle: number, r: () => number, wobble: number, from = 0, to = Math.PI * 2): P[] {
  const pts: P[] = [];
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const steps = Math.max(8, Math.round(((to - from) / (Math.PI * 2)) * 28));
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    const u = a * Math.cos(t);
    const v = b * Math.sin(t);
    pts.push({ x: cx + u * c - v * s + (r() - 0.5) * wobble, y: cy + u * s + v * c + (r() - 0.5) * wobble, p: 0.5, t: i });
  }
  return pts;
}

/** Height of the figure on the page, to express errors as a share of it. */
export function pageHeight(f: Figure): number {
  return f.height * f.scale;
}

/** Stick figure: one line per bone, a circle for the head. */
export function stickSketch(f: Figure, color: string, r: () => number, wobble = 0.012): Stroke[] {
  const w = pageHeight(f) * wobble;
  const out: Stroke[] = [];
  skeletonSegments(f).forEach(([a, b], k) => {
    if (k === 3) {
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const rad = Math.hypot(b.x - a.x, b.y - a.y) / 2;
      out.push(stroke(color, ellipse(c.x, c.y, rad * (0.95 + r() * 0.15), rad * (1.05 + r() * 0.1), r() * 0.4, r, w)));
    } else {
      out.push(stroke(color, line(a, b, r, w)));
    }
  });
  return out;
}

/** Outline drawing: the mannequin's parts drawn as their outlines, hidden parts left out. */
export function outlineSketch(f: Figure, color: string, r: () => number, shaded = false): Stroke[] {
  const w = pageHeight(f) * 0.006;
  const blobs = projectFigure(f).blobs.filter((b) => b.tone !== 2);
  const inside = (x: number, y: number, o: (typeof blobs)[number]) => {
    const c = Math.cos(-o.angle);
    const s = Math.sin(-o.angle);
    const u = (x - o.x) * c - (y - o.y) * s;
    const v = (x - o.x) * s + (y - o.y) * c;
    return (u / o.a) ** 2 + (v / o.b) ** 2 < 0.92;
  };
  const out: Stroke[] = [];
  for (const o of blobs) {
    const pts = ellipse(o.x, o.y, o.a, o.b, o.angle, r, w);
    // Keep the runs of the outline that no nearer part hides.
    let run: P[] = [];
    const flush = () => {
      if (run.length > 2) out.push(stroke(color, run));
      run = [];
    };
    for (const p of pts) {
      if (blobs.some((q) => q !== o && q.depth > o.depth && inside(p.x, p.y, q))) flush();
      else run.push(p);
    }
    flush();
    if (shaded && o.a > pageHeight(f) * 0.02) {
      // Hatching on the shadow side: short parallel lines inside the part.
      const c = Math.cos(o.angle);
      const s = Math.sin(o.angle);
      for (let k = -2; k <= 2; k++) {
        const u = (k / 3) * o.a;
        const half = o.b * Math.sqrt(Math.max(0, 1 - (u / o.a) ** 2));
        const a = { x: o.x + u * c - 0.1 * half * s, y: o.y + u * s + 0.1 * half * c };
        const b = { x: o.x + u * c - 0.85 * half * s + o.a * 0.15 * c, y: o.y + u * s + 0.85 * half * c + o.a * 0.15 * s };
        out.push(stroke(color, line(a, b, r, w)));
      }
    }
  }
  return out;
}

/** Stick figure plus a wrong first try of one arm, rubbed out with the eraser. */
export function erasedSketch(f: Figure, color: string, r: () => number): Stroke[] {
  const out = stickSketch(f, color, r);
  const segs = skeletonSegments(f);
  const [sh] = segs[6]!;
  const h = pageHeight(f);
  const wrong = { x: sh.x + h * 0.3 * (r() > 0.5 ? 1 : -1), y: sh.y - h * 0.15 };
  out.push(stroke(color, line(sh, wrong, r, h * 0.01)));
  // The eraser scrubs along the wrong line, a little past its start.
  const start = { x: sh.x + (wrong.x - sh.x) * 0.15, y: sh.y + (wrong.y - sh.y) * 0.15 };
  out.push(stroke('#000000', line(start, wrong, r, h * 0.01), 'eraser', h * 0.05));
  return out;
}

const PRESETS: readonly PoseId[] = ['stand', 'walk', 'run', 'sit', 'armsUp', 'action', 'thinking'];

/** A preset pose with every angle nudged a little, so no sketch is a preset exactly. */
export function randomPose(r: () => number, spread = 18): Pose {
  const base = POSES[PRESETS[Math.floor(r() * PRESETS.length)]!];
  const pose: Pose = {};
  for (const j of ['spine', 'neck', 'lShoulder', 'rShoulder', 'lElbow', 'rElbow', 'lHip', 'rHip', 'lKnee', 'rKnee'] as const) {
    const t = [...(base[j] ?? [0, 0, 0])] as JointTurn;
    t[0] += (r() - 0.5) * 2 * spread;
    if (j.endsWith('Shoulder') || j.endsWith('Hip')) t[2] += (r() - 0.5) * spread;
    if (j.endsWith('Elbow')) t[0] = Math.min(0, t[0]);
    if (j.endsWith('Knee')) t[0] = Math.max(0, t[0]);
    pose[j] = t;
  }
  for (const j of ['pelvis', 'chest'] as const) if (base[j]) pose[j] = [...base[j]!] as JointTurn;
  return pose;
}

/** Arms and a leg reaching toward the viewer: strong foreshortening. */
export function foreshortenedPose(r: () => number): Pose {
  const fwd = () => -70 - r() * 25;
  return {
    lShoulder: [fwd(), 0, 10 + r() * 15],
    rShoulder: [r() > 0.5 ? fwd() : -20, 0, -10 - r() * 15],
    lElbow: [-r() * 30, 0, 0],
    rElbow: [-r() * 40, 0, 0],
    lHip: [-60 - r() * 30, 0, 5],
    lKnee: [20 + r() * 40, 0, 0],
    rHip: [r() * 10, 0, -5],
    rKnee: [r() * 15, 0, 0],
  };
}

export interface BenchCase {
  /** The figures drawn, left to right. */
  truths: Figure[];
  strokes: Stroke[];
}

export type BenchStyle = 'stick' | 'wobbly' | 'outline' | 'shaded' | 'foreshortened' | 'erased' | 'pitched' | 'pair' | 'loose';

/** One test sketch of a style, from a seed. */
export function benchCase(style: BenchStyle, seed: number, fav: Favorite): BenchCase {
  const r = rng(seed * 7919 + style.length * 104729);
  const pose = style === 'foreshortened' ? foreshortenedPose(r) : randomPose(r);
  const yaw = style === 'foreshortened' ? (r() - 0.5) * 50 : (r() - 0.5) * 140;
  const pitch = style === 'pitched' ? (r() > 0.5 ? 1 : -1) * (12 + r() * 18) : 0;
  const truth: Figure = {
    ...newFigure('truth', 'meso', BENCH_PAGE),
    height: fav.height,
    weight: fav.weight,
    somatotype: fav.somatotype,
    frame: fav.frame,
    silhouette: fav.silhouette,
    x: 700 + r() * 700,
    y: 1200 + r() * 600,
    scale: 3 + r() * 4,
    yaw,
    pitch,
    pose,
  };
  if (style === 'pair') {
    // Two of the same character side by side: an arm of one reaches over the other's box.
    const a = { ...truth, x: 800, y: 1500, scale: 4, yaw: 20 + r() * 30, pose: { ...pose, rShoulder: [0, 0, -(70 + r() * 20)] as JointTurn, rElbow: [-10, 0, 0] as JointTurn } };
    const b = { ...truth, x: 800 + truth.height * 4 * (0.62 + r() * 0.1), y: 1500, scale: 4, yaw: -(20 + r() * 30), pose: randomPose(r) };
    return { truths: [a, b], strokes: [...stickSketch(a, fav.color, r), ...stickSketch(b, fav.color, r)] };
  }
  if (style === 'loose') {
    // The head drawn a little above the neck, and one forearm not touching its elbow.
    const lifted = stickSketch(truth, fav.color, r).map((st, k) => {
      const dy = k === 3 ? -pageHeight(truth) * 0.06 : 0;
      const dx = k === 7 ? pageHeight(truth) * 0.05 : 0;
      return { ...st, points: st.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) };
    });
    return { truths: [truth], strokes: lifted };
  }
  const strokes =
    style === 'outline'
      ? outlineSketch(truth, fav.color, r)
      : style === 'shaded'
        ? outlineSketch(truth, fav.color, r, true)
        : style === 'erased'
          ? erasedSketch(truth, fav.color, r)
          : stickSketch(truth, fav.color, r, style === 'wobbly' ? 0.03 : 0.012);
  return { truths: [truth], strokes };
}

/**
 * Mean distance between joints, as a share of the figure's height. A line
 * drawing can't show front from back, so the mirrored match counts too.
 */
export function jointError(fit: Figure, truth: Figure): number {
  const ja = projectFigure(fit).joints;
  const jb = projectFigure(truth).joints;
  const keys = Object.keys(ja) as (keyof typeof ja)[];
  const other = (k: string) => (k.startsWith('l') ? `r${k.slice(1)}` : k.startsWith('r') ? `l${k.slice(1)}` : k) as keyof typeof jb;
  const err = (swap: boolean) =>
    keys.reduce((s, k) => {
      const q = jb[swap ? other(k) : k];
      return s + Math.hypot(ja[k].x - q.x, ja[k].y - q.y);
    }, 0) / keys.length;
  return Math.min(err(false), err(true)) / pageHeight(truth);
}
