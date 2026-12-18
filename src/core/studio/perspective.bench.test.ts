/**
 * Bench for the perspective detector: hand-drawn-ish guides toward known
 * vanishing points, as a user would draw them. Runs only with VITE_BENCH=1:
 *   VITE_BENCH=1 npx vitest run src/core/studio/perspective.bench --silent=false
 */
import { describe, expect, it } from 'vitest';
import { detectPerspective, type PerspectiveKind } from './perspective';
import type { Stroke } from './types';
import type { Vec } from './view';

const page = { width: 2100, height: 2970 };
const LONG = Math.max(page.width, page.height);

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

let n = 0;
/** A stroke from a to b drawn by hand: a little wobble, an angle slip, and (with the brush) a small hook at the end. */
function hand(r: () => number, a: Vec, b: Vec, style: 'line' | 'brush'): Stroke {
  const slip = (r() - 0.5) * 2 * (style === 'line' ? 1.2 : 2) * (Math.PI / 180);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const c = Math.cos(slip);
  const s = Math.sin(slip);
  const e = { x: a.x + dx * c - dy * s, y: a.y + dx * s + dy * c };
  const L = Math.hypot(dx, dy);
  const nx = -(e.y - a.y) / L;
  const ny = (e.x - a.x) / L;
  const points = [];
  const steps = style === 'line' ? 1 : 40;
  const amp = style === 'line' ? 0 : L * 0.008;
  const phase = r() * 6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const w = amp * Math.sin(phase + t * 7) + (style === 'brush' && t > 0.95 ? (t - 0.95) * L * 0.4 : 0);
    points.push({ x: a.x + (e.x - a.x) * t + nx * w, y: a.y + (e.y - a.y) * t + ny * w, p: 1, t: i });
  }
  return { id: `b${++n}`, tool: 'brush', color: '#16161a', size: 4, pressure: false, points };
}

type Case = { kind: PerspectiveKind; vps: Vec[]; strokes: Stroke[] };
const rand = (r: () => number, lo: number, hi: number) => lo + (hi - lo) * r();
const pointOnPage = (r: () => number) => ({ x: rand(r, 150, page.width - 150), y: rand(r, 150, page.height - 150) });

/** `count` lines toward `vp`: `reach` says how far they go (share of the way; 1 touches it, more goes past). */
function rays(r: () => number, vp: Vec, count: number, reach: [number, number], style: 'line' | 'brush', from?: () => Vec): Stroke[] {
  const out: Stroke[] = [];
  for (let i = 0; i < count; i++) {
    let a = from ? from() : pointOnPage(r);
    let tries = 0;
    while (Math.hypot(a.x - vp.x, a.y - vp.y) < LONG * 0.25 && tries++ < 20) a = from ? from() : pointOnPage(r);
    const k = rand(r, reach[0], reach[1]);
    out.push(hand(r, a, { x: a.x + (vp.x - a.x) * k, y: a.y + (vp.y - a.y) * k }, style));
  }
  return out;
}

const verticals = (r: () => number, count: number, style: 'line' | 'brush') =>
  Array.from({ length: count }, () => {
    const x = rand(r, 300, 1800);
    const y = rand(r, 400, 1400);
    return hand(r, { x, y }, { x, y: y + rand(r, 500, 1200) }, style);
  });

function benchCase(name: string, seed: number): Case {
  const r = rng(seed * 7919 + name.length * 31);
  const style: 'line' | 'brush' = name.endsWith('brush') ? 'brush' : 'line';
  const per = name.includes('-2') ? 2 : 3;
  if (name.startsWith('one-touch')) {
    const vp = pointOnPage(r);
    return { kind: 'one', vps: [vp], strokes: rays(r, vp, per, [0.97, 1.0], style) };
  }
  if (name.startsWith('one-short')) {
    const vp = pointOnPage(r);
    return { kind: 'one', vps: [vp], strokes: rays(r, vp, per, [0.3, 0.7], style) };
  }
  if (name.startsWith('two')) {
    const y = rand(r, 700, 2200);
    const left = { x: rand(r, -2500, -100), y };
    const right = { x: rand(r, page.width + 100, page.width + 2500), y: y + rand(r, -20, 20) };
    const corner = () => ({ x: rand(r, 700, 1400), y: rand(r, 300, 2700) });
    const reach: [number, number] = [0.2, 0.5];
    return {
      kind: 'two',
      vps: [left, right],
      strokes: [...rays(r, left, per, reach, style, corner), ...rays(r, right, per, reach, style, corner), ...verticals(r, 2, style)],
    };
  }
  // three
  const y = rand(r, 900, 1800);
  const left = { x: rand(r, -2000, -200), y };
  const right = { x: rand(r, page.width + 200, page.width + 2000), y };
  const down = { x: rand(r, 800, 1300), y: rand(r, page.height + 1500, page.height + 5000) };
  const corner = () => ({ x: rand(r, 700, 1400), y: rand(r, 300, 1200) });
  return {
    kind: 'three',
    vps: [left, right, down],
    strokes: [...rays(r, left, per, [0.2, 0.5], style, corner), ...rays(r, right, per, [0.2, 0.5], style, corner), ...rays(r, down, per, [0.2, 0.4], style, corner)],
  };
}

/** Right when the kind matches and every true point was found near where it is (closer points must be closer). */
function score(c: Case): { ok: boolean; err: number } {
  const d = detectPerspective(c.strokes, page);
  if (!d.ok || d.perspective.kind !== c.kind) return { ok: false, err: 1 };
  const found = d.perspective.points.flatMap((v) => (v.finite ? [v.at] : []));
  const centre = { x: page.width / 2, y: page.height / 2 };
  let worst = 0;
  for (const vp of c.vps) {
    const dist = Math.hypot(vp.x - centre.x, vp.y - centre.y);
    const tol = LONG * 0.03 + dist * 0.12;
    const best = Math.min(...found.map((f) => Math.hypot(f.x - vp.x, f.y - vp.y)));
    worst = Math.max(worst, best / tol);
  }
  return { ok: worst <= 1, err: worst };
}

const NAMES = [
  'one-touch-2', 'one-touch-3', 'one-touch-2-brush', 'one-short-2', 'one-short-3', 'one-short-2-brush',
  'two-short-2', 'two-short-3', 'two-short-2-brush', 'three-2', 'three-3', 'three-2-brush',
];

describe.skipIf(!import.meta.env.VITE_BENCH)('perspective bench', () => {
  it('reports how often the detector gets it right', () => {
    const cases = Number(import.meta.env.VITE_BENCH_CASES ?? 40);
    let total = 0;
    let right = 0;
    for (const name of NAMES) {
      let ok = 0;
      for (let s = 1; s <= cases; s++) if (score(benchCase(name, s)).ok) ok++;
      total += cases;
      right += ok;
      console.log(`${name.padEnd(20)} ${ok}/${cases}`);
    }
    console.log(`TOTAL ${right}/${total}`);
    expect(total).toBeGreaterThan(0);
  });
});
