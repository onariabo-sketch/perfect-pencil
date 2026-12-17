// Generates the Perfect Pencil app icon: a rounded square with a gold border,
// framing the finished last page of an invented manga on a desk at night,
// seen from the author's seat. A silver manga G-pen nib with an engraved
// (guilloché) pattern comes in from outside the frame and is finishing, in the
// foreground, an invented signature in a romantic hand that turns into a
// heartbeat and a heart. A prism hologram drifts over everything drawn on the
// page, and distant coloured lights glow beyond it and reflect on the chrome of
// the nib and on the wet ink.
//
// The scene is modelled in 3D (the page plane and a curled metal sheet for the
// nib) and projected with a pinhole camera, so the perspective is real: the
// page recedes to a vanishing point and the nib grows as it nears the viewer.
//
// Outputs (in public/):
//   icon.svg, favicon.svg       static icon (rounded square, gold border)
//   icon-maskable.svg           full-bleed square without the border (maskable)
//   icon-animated.svg           same art with the lights flickering and a
//                               reflection sweeping the nib, in CSS (stops
//                               with reduced motion)
//   PNGs for the PWA manifest   only if `@resvg/resvg-js` can be imported
// With `--gif`, it also writes docs/identidad-visual/icono-animado.gif, which
// needs `@resvg/resvg-js` and ImageMagick's `convert`. Neither is a project
// dependency: without them the script says how to get the files.
//
//   npm run icons            (add -- --gif for the GIF)
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// Brand colours (same values as the tokens in src/styles.css).
const C = {
  night: '#07110f',
  jadeDeep: '#0a3a30',
  jade: '#14785f',
  jadeLight: '#3fb894',
  jadeGlint: '#a6ecd6',
  goldShadow: '#5c300b',
  goldDeep: '#9a5418',
  gold: '#e39a3b',
  goldLight: '#f7c873',
  goldGlint: '#fff3d6',
};

const LOOP_SECONDS = 4; // one animation cycle
const INK = '#121316';
// The hologram's colours, saturated so the ink stays readable on paper, and
// the width of one round of them (the drift moves one round per loop).
const HOLO = ['#e0457b', '#e3a22b', '#1fb57f', '#2f8fe0', '#7d5be0'];
// One round of colours, slanting up to the right.
const HOLO_DIR = { x: 176.6, y: -93.9 };
const f = (n) => Number(n.toFixed(1));
const f2 = (n) => Number(n.toFixed(2));

// ---------------------------------------------------------------- vectors

const v3 = (x, y, z) => ({ x, y, z });
const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const mul = (a, s) => v3(a.x * s, a.y * s, a.z * s);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const norm = (a) => mul(a, 1 / (Math.hypot(a.x, a.y, a.z) || 1));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgb = ([r, g, b]) =>
  `#${[r, g, b].map((x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('')}`;

/** Small deterministic PRNG so every build draws the same speckles. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------- camera
//
// World: the manga page lies in the plane z = 0 (x to the right, y up, z
// toward the viewer); beyond its top edge, far away, the city's lights. The
// nib tip touches the page at the origin.

const CAM = v3(0, -200, 380);
const LOOK = v3(-80, 200, 0);
const FOCAL = 420;
const FWD = norm(sub(LOOK, CAM));
const RIGHT = norm(cross(FWD, v3(0, 1, 0)));
const UP = cross(RIGHT, FWD);
const CENTER = { x: 250, y: 240 };
const PAGE_TOP = 600;

function project(p) {
  const d = sub(p, CAM);
  const z = dot(d, FWD);
  return { x: CENTER.x + (FOCAL * dot(d, RIGHT)) / z, y: CENTER.y - (FOCAL * dot(d, UP)) / z, z };
}
/** The world point at screen (x, y) and `depth` in front of the camera. */
function unproject(x, y, depth) {
  return add(
    add(CAM, mul(FWD, depth)),
    add(mul(RIGHT, ((x - CENTER.x) * depth) / FOCAL), mul(UP, (-(y - CENTER.y) * depth) / FOCAL)),
  );
}
const pt = (p) => `${f(p.x)} ${f(p.y)}`;
const NEAR = 20;
const depthOf = (p) => dot(sub(p, CAM), FWD);
/** Clips a 3D polygon to the part in front of the camera, then projects it. */
function clipProject(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const da = depthOf(a) - NEAR;
    const db = depthOf(b) - NEAR;
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) out.push(add(a, mul(sub(b, a), da / (da - db))));
  }
  return out.map(project);
}
/** Clips a 3D segment to the part in front of the camera, then projects it. */
function clipSegment(a, b) {
  const da = depthOf(a) - NEAR;
  const db = depthOf(b) - NEAR;
  if (da < 0 && db < 0) return null;
  if (da < 0) a = add(a, mul(sub(b, a), da / (da - db)));
  if (db < 0) b = add(b, mul(sub(a, b), db / (db - da)));
  return [project(a), project(b)];
}
// Screen-space bounds: anything beyond is clipped, so far-away geometry never
// asks a renderer for a huge off-screen layer.
const BOX = { min: -80, max: 592 };
function clipBox(pts) {
  let out = pts;
  const edges = [
    [(p) => p.x - BOX.min, 'x'],
    [(p) => BOX.max - p.x, 'x'],
    [(p) => p.y - BOX.min, 'y'],
    [(p) => BOX.max - p.y, 'y'],
  ];
  for (const [inside] of edges) {
    const res = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      const b = out[(i + 1) % out.length];
      const da = inside(a);
      const db = inside(b);
      if (da >= 0) res.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        res.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    out = res;
  }
  return out;
}
const poly = (pts) => {
  const c = clipBox(pts);
  return c.length > 2 ? `M${c.map(pt).join(' L')} Z` : '';
};
/** An open polyline, cut where it leaves the screen bounds. */
function line(pts) {
  const inBox = (p) => p.x >= BOX.min && p.x <= BOX.max && p.y >= BOX.min && p.y <= BOX.max;
  const parts = [];
  let cur = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (inBox(p)) {
      if (!cur.length && i > 0) cur.push(edgePoint(pts[i - 1], p));
      cur.push(p);
    } else if (cur.length) {
      cur.push(edgePoint(p, cur[cur.length - 1]));
      parts.push(cur);
      cur = [];
    } else if (i > 0) {
      // Both ends outside: keep the piece that crosses the screen, if any.
      const seg = clipBox([pts[i - 1], p]);
      if (seg.length >= 2) parts.push(seg.slice(0, 2));
    }
  }
  if (cur.length) parts.push(cur);
  return parts.filter((q) => q.length > 1).map((q) => `M${q.map(pt).join(' L')}`).join(' ');
}
/** Where the segment from `out` (outside) to `inn` (inside) meets the bounds. */
function edgePoint(out, inn) {
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    const p = { x: inn.x + (out.x - inn.x) * m, y: inn.y + (out.y - inn.y) * m };
    if (p.x >= BOX.min && p.x <= BOX.max && p.y >= BOX.min && p.y <= BOX.max) lo = m;
    else hi = m;
  }
  return { x: inn.x + (out.x - inn.x) * lo, y: inn.y + (out.y - inn.y) * lo };
}

// ---------------------------------------------------------------- lights

// Distant lights beyond the page: the city at night, out of focus. Their
// colours are the brand's prism plus gold and jade. `at` is where each one
// sits on screen and `dist` how far away it is; `amp` and `speed` drive the
// flicker (speed is cycles per loop, so the GIF loops without a seam).
const LIGHTS = [
  { at: [46, 96], dist: 9000, color: '#ff8fab', r: 20, amp: 0.55, speed: 1, phase: 0.1 },
  { at: [122, 58], dist: 12000, color: '#ffcf7a', r: 24, amp: 0.25, speed: 1, phase: 0.55 },
  { at: [84, 126], dist: 15000, color: '#7cc8ff', r: 15, amp: 0.6, speed: 2, phase: 0.3 },
  { at: [196, 40], dist: 11000, color: '#9cf2c6', r: 17, amp: 0.45, speed: 1, phase: 0.8 },
  { at: [26, 46], dist: 14000, color: '#b79bff', r: 14, amp: 0.6, speed: 2, phase: 0.05 },
  { at: [158, 94], dist: 18000, color: '#f7c873', r: 11, amp: 0.35, speed: 1, phase: 0.35 },
  { at: [262, 28], dist: 16000, color: '#3fb894', r: 12, amp: 0.5, speed: 1, phase: 0.65 },
].map((l) => ({ ...l, p: unproject(l.at[0], l.at[1], l.dist) }));

// Key light: the desk lamp, above and behind the author's left shoulder.
const KEY = norm(v3(-0.5, -0.35, 0.8));

// ---------------------------------------------------------------- the nib

// Half-width of the nib along its axis (u = distance from the tip): the
// G-pen's long point, the shoulder notches, then the body that leaves the
// frame. Units match the world.
const NIB_LEN = 520;
const NIB_SCALE = 1.5; // the nib is drawn larger than life next to the ink
function halfWidth(u) {
  u /= NIB_SCALE;
  const k = [
    [0, 0],
    [14, 4.2],
    [60, 17],
    [96, 25],
    [104, 26],
    [110, 24.5],
    [118, 27],
    [128, 33],
    [170, 46],
    [230, 56],
    [330, 64],
    [NIB_LEN, 70],
  ];
  for (let i = 1; i < k.length; i++) {
    if (u <= k[i][0]) {
      const t = (u - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      return mix(k[i - 1][1], k[i][1], t * t * (3 - 2 * t)) * NIB_SCALE;
    }
  }
  return k[k.length - 1][1] * NIB_SCALE;
}
const CURL = 58 * NIB_SCALE; // radius of the sheet's curl: the nib's rounded back
const THICK = 2.6; // metal thickness, seen on the edges

// Nib frame: AXIS from the tip toward the holder, SIDE across, TOP out of
// the convex back. Rolled so the viewer sees the engraved back.
// Up and to the right on screen, and toward the viewer.
const AXIS = norm(add(add(mul(RIGHT, 0.55), mul(UP, 0.85)), mul(FWD, -0.2)));
const ROLL = 0.3; // radians around the axis
const SIDE = (() => {
  const s0 = norm(cross(v3(0, 0, 1), AXIS));
  const t0 = norm(cross(s0, AXIS));
  return norm(add(mul(s0, Math.cos(ROLL)), mul(t0, Math.sin(ROLL))));
})();
const TOP = (() => {
  const t = norm(cross(SIDE, AXIS));
  // Face the camera.
  return dot(t, sub(CAM, v3(0, 0, 0))) > 0 ? t : mul(t, -1);
})();
const NIB_LIFT = 1.2; // the tip just touches the page

/** A point on the nib's top surface: u along the axis, v across (-w..w). */
function nibPoint(u, v, depth = 0) {
  const th = v / CURL;
  const r = CURL - depth;
  return add(
    add(mul(AXIS, u), mul(SIDE, r * Math.sin(th))),
    add(mul(TOP, r * Math.cos(th) - CURL), v3(0, 0, NIB_LIFT)),
  );
}
function nibNormal(u, v) {
  const th = v / CURL;
  return norm(add(mul(SIDE, Math.sin(th)), mul(TOP, Math.cos(th))));
}

// Chrome: what the metal reflects. The world's up is +z (out of the desk);
// +y runs away from the author toward the window and the night beyond.
function environment(r) {
  // Below: the lit page and desk, warm and fairly bright. Above: a dark
  // room, a little lighter overhead. Toward the window, a band of city glow
  // at the horizon; the desk lamp as a broad soft lobe.
  let lum = r.z < 0 ? mix(0.46, 0.3, clamp(-r.z)) : mix(0.12, 0.26, Math.pow(clamp(r.z), 0.8));
  lum += 0.6 * Math.exp(-Math.pow((r.z - 0.04) / 0.08, 2)) * clamp(r.y + 0.4);
  lum += 0.5 * Math.pow(clamp(dot(r, KEY)), 5);
  return lum;
}

const SILVER_DARK = [24, 30, 34];
const SILVER_LIGHT = [236, 242, 246];

function shadeMetal(p, n, underside = false) {
  const view = norm(sub(CAM, p));
  const nn = dot(n, view) < 0 ? mul(n, -1) : n;
  const r = sub(mul(nn, 2 * dot(nn, view)), view);
  let lum = environment(r);
  const key = Math.pow(clamp(dot(r, KEY)), 60) * 0.7;
  lum = clamp(lum + key);
  if (underside) lum *= 0.45;
  const c = SILVER_DARK.map((d, i) => mix(d, SILVER_LIGHT[i], lum));
  // A faint cool tint from the night sky.
  return rgb([c[0] * 0.97, c[1] * 0.99, c[2] * 1.02]);
}

const NU = 40;
const NV = 20;
// Far enough to leave the frame, but never past the camera.
const UMAX = (() => {
  let u = 470 * NIB_SCALE;
  const close = (x) => [-1, 0, 1].some((k) => depthOf(nibPoint(x, k * halfWidth(x))) < 140);
  while (u > 100 && close(u)) u -= 5;
  return u;
})();

function nibGeometry() {
  const us = [];
  for (let i = 0; i <= NU; i++) {
    // Denser near the tip, where it is small on screen and detailed.
    const t = i / NU;
    us.push(UMAX * Math.pow(t, 1.35));
  }
  const faces = [];
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const u0 = us[i];
      const u1 = us[i + 1];
      const corner = (u, s) => nibPoint(u, mix(-1, 1, s) * halfWidth(u));
      const quad = [corner(u0, j / NV), corner(u1, j / NV), corner(u1, (j + 1) / NV), corner(u0, (j + 1) / NV)];
      const um = (u0 + u1) / 2;
      const vm = mix(-1, 1, (j + 0.5) / NV) * halfWidth(um);
      const c = nibPoint(um, vm);
      const n = nibNormal(um, vm);
      const view = norm(sub(CAM, c));
      const back = dot(n, view) < 0;
      faces.push({ quad, center: c, color: shadeMetal(c, n, back) });
    }
  }
  // The metal's thickness along both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < NU; i++) {
      const a = us[i];
      const b = us[i + 1];
      const e = (u, d) => nibPoint(u, side * halfWidth(u), d);
      const quad = [e(a, 0), e(b, 0), e(b, THICK), e(a, THICK)];
      const um = (a + b) / 2;
      const c = e(um, THICK / 2);
      const n = norm(add(mul(SIDE, side * Math.cos(halfWidth(um) / CURL)), mul(TOP, -Math.sin(halfWidth(um) / CURL) * side * side)));
      faces.push({ quad, center: c, color: shadeMetal(c, n), edge: true });
    }
  }
  for (const face of faces) face.depth = project(face.center).z;
  faces.sort((a, b) => b.depth - a.depth);
  return faces;
}

/** Along the nib, the line where the curl reflects the street lamp. */
function reflectionLine(dir, sharp) {
  const out = [];
  for (let i = 0; i <= 80; i++) {
    const u = 6 + (UMAX - 6) * Math.pow(i / 80, 1.3);
    const w = halfWidth(u);
    let best = null;
    for (let k = 0; k <= 60; k++) {
      const v = mix(-1, 1, k / 60) * w * 0.98;
      const p = nibPoint(u, v);
      const n = nibNormal(u, v);
      const view = norm(sub(CAM, p));
      const r = sub(mul(n, 2 * dot(n, view)), view);
      const s = dot(r, dir);
      if (!best || s > best.s) best = { s, p, n, view };
    }
    if (best && dot(best.n, best.view) > 0.05) {
      out.push({ ...project(best.p), s: Math.pow(clamp(best.s), sharp), u });
    }
  }
  return out;
}

/**
 * A distant light's reflection in the chrome: a thin coloured line running
 * along the curl, brightest where the light "lands" on the metal. The lights
 * sit up and to the left, so their lines gather on the side of the curl that
 * faces them, each at its own place across the nib.
 */
function lightStreak(i) {
  const dir = norm(LIGHTS[i].p);
  const probe = 0.6 * halfWidth(300);
  const sign = dot(nibNormal(300, probe), dir) >= dot(nibNormal(300, -probe), dir) ? 1 : -1;
  const across = sign * (0.12 + 0.72 * ((i * 0.37 + 0.1) % 1));
  const centre = 0.08 + 0.32 * ((i * 0.61 + 0.2) % 1);
  const out = [];
  for (let k = 0; k <= 70; k++) {
    const t = 0.02 + 0.6 * (k / 70);
    const u = UMAX * t;
    const p = nibPoint(u, across * halfWidth(u) * 0.97);
    const glow = Math.exp(-Math.pow((t - centre) / 0.12, 2));
    out.push({ ...project(p), s: 0.12 + 0.88 * glow, u });
  }
  return out;
}

/** Engraving: guilloché bands and a scroll, drawn in the nib's (u, v) space. */
function engravingPaths() {
  const paths = [];
  const onNib = (u, s) => project(nibPoint(u, s * halfWidth(u) * 0.86));
  // Guilloché: interlaced sine lines across the back of the nib.
  for (let k = 0; k < 9; k++) {
    for (const sign of [1, -1]) {
      const pts = [];
      for (let i = 0; i <= 90; i++) {
        const u = 128 * NIB_SCALE + (UMAX - 128 * NIB_SCALE) * (i / 90);
        const s = -0.82 + (k / 8) * 1.64 + sign * 0.07 * Math.sin(u / (7.5 * NIB_SCALE) + k * 0.9);
        pts.push(onNib(u, s));
      }
      paths.push(line(pts));
    }
  }
  // Border lines framing the engraved field.
  for (const s of [-0.9, 0.9]) {
    const pts = [];
    for (let i = 0; i <= 60; i++) pts.push(onNib(124 * NIB_SCALE + (UMAX - 124 * NIB_SCALE) * (i / 60), s));
    paths.push(line(pts));
  }
  // A scroll (volute) on each shoulder, between the breather hole and the field.
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 70; i++) {
      const a = (i / 70) * Math.PI * 3.2;
      const rad = 1 - i / 85;
      const u = (108 + Math.cos(a) * 6 * rad) * NIB_SCALE;
      const s = side * (0.6 + Math.sin(a) * 0.2 * rad);
      pts.push(onNib(u, s));
    }
    paths.push(line(pts));
  }
  // Cross line under the field.
  const cross1 = [];
  for (let i = 0; i <= 30; i++) cross1.push(onNib(124 * NIB_SCALE, -0.9 + (1.8 * i) / 30));
  paths.push(line(cross1));
  return paths.join(' ');
}

const HOLE_U = 116 * NIB_SCALE;

function nibDetails() {
  // The slit, from the tip to the breather hole.
  const slit = [];
  for (let i = 0; i <= 30; i++) slit.push(project(nibPoint(2 + (HOLE_U - 8) * (i / 30), 0)));
  // Breather hole: a small ellipse, cut through the metal.
  const hole = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * 2 * Math.PI;
    hole.push(project(nibPoint(HOLE_U + Math.cos(a) * 6.5 * NIB_SCALE, Math.sin(a) * 5.4 * NIB_SCALE)));
  }
  const holeLip = [];
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI * 0.1 + (i / 18) * Math.PI * 0.9;
    holeLip.push(project(nibPoint(HOLE_U + Math.cos(a) * 6.5 * NIB_SCALE, Math.sin(a) * 5.4 * NIB_SCALE)));
  }
  return { slit: line(slit), hole: poly(hole), holeLip: line(holeLip) };
}

/** Outline of the nib's visible top surface (for clipping and the rim). */
function nibOutline() {
  const left = [];
  const right = [];
  for (let i = 0; i <= 120; i++) {
    const u = UMAX * Math.pow(i / 120, 1.3);
    left.push(project(nibPoint(u, -halfWidth(u), THICK)));
    right.push(project(nibPoint(u, halfWidth(u), THICK)));
  }
  return poly([...left, ...right.reverse()]);
}

/** The nib's shadow on the page, from the lamp. */
function nibShadow() {
  const d = mul(KEY, -1); // the way the lamp light travels
  const onPage = (p) => {
    const t = -p.z / d.z;
    return project(add(p, mul(d, t)));
  };
  const left = [];
  const right = [];
  for (let i = 0; i <= 60; i++) {
    const u = UMAX * (i / 60);
    left.push(onPage(nibPoint(u, -halfWidth(u))));
    right.push(onPage(nibPoint(u, halfWidth(u))));
  }
  return poly([...left, ...right.reverse()]);
}

// ---------------------------------------------------------------- the page
//
// The last page of a manga, finished and inked, lying on the author's desk
// and seen from the author's seat: its lower right corner fills the frame,
// the far edge recedes toward the night beyond. Page coordinates are the
// plane's (x, y): the page runs from PAGE.left to PAGE.right and from
// PAGE.bottom to PAGE.top, and the signature sits in the bottom margin, the
// part nearest the viewer.

const W = (x, y, z = 0) => project(v3(x, y, z));
const PAGE = { left: -700, right: 96, bottom: -94, top: PAGE_TOP };
const FOLD = 40; // size of the folded corner
const P2 = (x, y, z = 0) => v3(x, y, z);
const planePoly = (pts, z = 0.4) => poly(clipProject(pts.map((p) => P2(p.x, p.y, z))));
const planeLine = (pts, z = 0.4) => line(pts.map((p) => W(p.x, p.y, z)));
/** Screen pixels per page unit near a page point. */
const scaleAt = (x, y) => {
  const a = W(x, y);
  const b = W(x + 1, y);
  const c = W(x, y + 1);
  return (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - a.x, c.y - a.y)) / 2;
};

// Panels of the page, in page coordinates. Each panel's drawing is written in
// its own (u, v) units: u to the right, v down from the panel's top left.
const PANELS = {
  sky: { x0: -560, x1: 70, y0: 430, y1: 570 },
  eye: { x0: -560, x1: -180, y0: 240, y1: 420 },
  spark: { x0: -170, x1: 70, y0: 240, y1: 420 },
  last: { x0: -560, x1: 70, y0: 60, y1: 230 },
};

/** Flattens a path of absolute M, L, H, V, Q, C and Z commands into point lists. */
function flatten(d) {
  const tok = d.match(/[MLHVQCZ]|-?\d*\.?\d+(?:e-?\d+)?/g);
  const subs = [];
  let cur = null;
  let x = 0;
  let y = 0;
  let i = 0;
  let cmd = '';
  const num = () => Number(tok[i++]);
  while (i < tok.length) {
    if (/[A-Z]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') {
      x = num();
      y = num();
      cur = { pts: [{ x, y }], closed: false };
      subs.push(cur);
      cmd = 'L';
    } else if (cmd === 'L') {
      x = num();
      y = num();
      cur.pts.push({ x, y });
    } else if (cmd === 'H') {
      x = num();
      cur.pts.push({ x, y });
    } else if (cmd === 'V') {
      y = num();
      cur.pts.push({ x, y });
    } else if (cmd === 'Q') {
      const [x1, y1, x2, y2] = [num(), num(), num(), num()];
      for (let k = 1; k <= 8; k++) {
        const t = k / 8;
        const a = (1 - t) * (1 - t);
        const b = 2 * (1 - t) * t;
        const c = t * t;
        cur.pts.push({ x: a * x + b * x1 + c * x2, y: a * y + b * y1 + c * y2 });
      }
      x = x2;
      y = y2;
    } else if (cmd === 'C') {
      const [x1, y1, x2, y2, x3, y3] = [num(), num(), num(), num(), num(), num()];
      for (let k = 1; k <= 12; k++) {
        const t = k / 12;
        const a = (1 - t) ** 3;
        const b = 3 * (1 - t) ** 2 * t;
        const c = 3 * (1 - t) * t * t;
        const e = t ** 3;
        cur.pts.push({ x: a * x + b * x1 + c * x2 + e * x3, y: a * y + b * y1 + c * y2 + e * y3 });
      }
      x = x3;
      y = y3;
    } else if (cmd === 'Z') {
      cur.closed = true;
      cmd = '';
    } else {
      i++;
    }
  }
  return subs;
}

const circle = (cx, cy, r, n = 20) =>
  `M${cx + r} ${cy}` + Array.from({ length: n }, (_, k) => {
    const a = ((k + 1) / n) * 2 * Math.PI;
    return ` L${f2(cx + r * Math.cos(a))} ${f2(cy + r * Math.sin(a))}`;
  }).join('') + ' Z';
const ellipse = (cx, cy, rx, ry, rot = 0, n = 16) =>
  `M` + Array.from({ length: n }, (_, k) => {
    const a = (k / n) * 2 * Math.PI;
    const ex = rx * Math.cos(a);
    const ey = ry * Math.sin(a);
    return `${f2(cx + ex * Math.cos(rot) - ey * Math.sin(rot))} ${f2(cy + ex * Math.sin(rot) + ey * Math.cos(rot))}`;
  }).join(' L') + ' Z';

/**
 * A panel's drawing, projected: `fills` (black), `whites` (paper-white fills
 * drawn over the black, outlined) and `strokes` (pen lines, `w` page units).
 */
function panelArt(panel, { fills = [], whites = [], strokes = [] }) {
  const map = (p) => W(panel.x0 + p.x, panel.y1 - p.y, 0.4);
  const out = { fill: [], white: [], strokes: [], back: [] };
  for (const d of fills) for (const s of flatten(d)) out.fill.push(poly(s.pts.map(map)));
  for (const d of whites) for (const s of flatten(d)) out.white.push(poly(s.pts.map(map)));
  for (const { d, w, back = false } of strokes) {
    for (const s of flatten(d)) {
      const p0 = s.pts[0];
      const sw = Math.round(w * scaleAt(panel.x0 + p0.x, panel.y1 - p0.y) * 4) / 4;
      const pts = s.closed ? [...s.pts, s.pts[0]] : s.pts;
      (back ? out.back : out.strokes).push({ d: line(pts.map(map)), w: Math.max(0.25, sw) });
    }
  }
  return out;
}

/** Night skyline: a dotted sky, a crescent moon, towers with lit windows. */
function skyArt() {
  const fills = [];
  const whites = [];
  const strokes = [];
  // Screentone sky: dots that grow toward the top.
  const dots = [];
  for (let v = 5; v < 72; v += 8) {
    for (let u = 4 + ((v / 8) % 2) * 4; u < 626; u += 8) {
      const r = 0.5 + 2.2 * Math.pow(1 - v / 72, 1.3);
      if (r > 0.8) dots.push(`M${f(u - r)} ${v} L${u} ${f(v - r)} L${f(u + r)} ${v} L${u} ${f(v + r)} Z`);
    }
  }
  fills.push(dots.join(' '));
  // Crescent moon.
  const moon = [];
  for (let k = 0; k <= 24; k++) {
    const a = -Math.PI / 2 + (k / 24) * Math.PI * 2 * 0.5;
    moon.push(`${f2(520 + 30 * Math.cos(a - Math.PI))} ${f2(48 + 30 * Math.sin(a - Math.PI))}`);
  }
  for (let k = 24; k >= 0; k--) {
    const a = -Math.PI / 2 + (k / 24) * Math.PI;
    moon.push(`${f2(510 + 26 * Math.cos(a + Math.PI) * 0.55)} ${f2(48 + 30 * Math.sin(a + Math.PI) * -1)}`);
  }
  whites.push(`M${moon.join(' L')} Z`);
  // Towers along the bottom, with a few windows lit.
  const rand = rng(7);
  let u = 0;
  const towers = [];
  const windows = [];
  const pw = PANELS.sky.x1 - PANELS.sky.x0;
  while (u < pw - 20) {
    const w = Math.min(26 + rand() * 40, pw - u);
    const h = 40 + rand() * 70;
    towers.push(`M${f(u)} 140 L${f(u)} ${f(140 - h)} L${f(u + w)} ${f(140 - h)} L${f(u + w)} 140 Z`);
    for (let wy = 140 - h + 8; wy < 130; wy += 11) {
      for (let wx = u + 5; wx < u + w - 6; wx += 9) {
        if (rand() < 0.35) windows.push(`M${f(wx)} ${f(wy)} L${f(wx + 4)} ${f(wy)} L${f(wx + 4)} ${f(wy + 5)} L${f(wx)} ${f(wy + 5)} Z`);
      }
    }
    u += w + 3;
  }
  fills.push(towers.join(' '));
  whites.push(windows.join(' '));
  strokes.push({ d: `M0 140 L${pw} 140`, w: 1.4 });
  return panelArt(PANELS.sky, { fills, whites, strokes });
}

/** Close-up of an eye: lid, lashes, an iris with highlights, a tear, hair. */
function eyeArt() {
  const fills = [
    ellipse(200, 90, 31, 33),
    'M104 86 Q200 10 298 72 L304 60 Q200 -4 96 74 Z',
    'M292 70 L322 52 L300 74 Z M284 62 L306 36 L294 66 Z M274 54 L290 26 L284 58 Z',
  ];
  const whites = [ellipse(214, 74, 10, 8, -0.4), ellipse(186, 110, 5, 4), 'M150 128 Q140 146 150 156 Q160 146 150 128 Z'];
  const strokes = [
    { d: circle(200, 90, 20, 24), w: 1.2 },
    { d: 'M122 110 Q200 142 274 100', w: 2.2 },
    { d: 'M126 30 Q200 2 282 22', w: 5 },
    { d: 'M0 20 C60 46 110 -6 170 40', w: 1.6 },
    { d: 'M0 44 C50 70 96 20 140 60', w: 1.6 },
    { d: 'M20 0 C70 30 140 -8 200 18', w: 1.4 },
    { d: 'M0 70 C40 92 70 58 100 90', w: 1.4 },
    { d: 'M300 150 Q320 120 340 132', w: 1.2 },
  ];
  return panelArt(PANELS.eye, { fills, whites, strokes });
}

/** A beat of emotion: focus lines toward a four-point sparkle. */
function sparkArt() {
  const fills = [];
  const rand = rng(23);
  const pw = PANELS.spark.x1 - PANELS.spark.x0;
  const ph = PANELS.spark.y1 - PANELS.spark.y0;
  const cx = pw / 2;
  const cy = ph / 2;
  // Distance from the centre to the panel's edge along angle t.
  const reach = (t) => Math.min(Math.abs(cx / (Math.cos(t) || 1e-9)), Math.abs(cy / (Math.sin(t) || 1e-9)));
  const wedges = [];
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * 2 * Math.PI + rand() * 0.05;
    const r0 = 42 + rand() * 24;
    const w = 0.01 + rand() * 0.018;
    const p = (r, t) => `${f(cx + r * Math.cos(t))} ${f(cy + r * Math.sin(t))}`;
    wedges.push(`M${p(r0, a)} L${p(reach(a - w), a - w)} L${p(reach(a + w), a + w)} Z`);
  }
  fills.push(wedges.join(' '));
  const star = (x, y, r) =>
    `M${x} ${y - r} Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y} Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r} Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y} Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r} Z`;
  const whites = [star(cx, cy, 30), star(cx + 34, cy - 26, 9), star(cx - 30, cy + 30, 6)];
  return panelArt(PANELS.spark, { fills, whites, strokes: [] });
}

function lastArt() {
  const pw = PANELS.last.x1 - PANELS.last.x0;
  const strokes = [];
  // Evening sky in pen hatching, thinning out toward the horizon.
  for (let v = 10; v < 84; v += 8) {
    const gap = 330 + (v * 1.7) % 90;
    strokes.push({ d: `M0 ${v} L${pw} ${v}`, w: 0.8, back: true });
  }
  // The hill, the tree (outlined crown, inked trunk), the two figures.
  strokes.push({ d: `M0 128 Q170 96 330 112 Q500 128 ${pw} 100`, w: 2 });
  strokes.push({ d: 'M0 146 Q120 132 230 140 M260 150 Q400 136 520 150', w: 0.8 });
  // Leaf clusters in the tree's crown.
  strokes.push({ d: 'M224 72 Q238 60 252 72 M258 46 Q274 34 290 46 M300 70 Q316 58 332 72 M238 90 Q254 80 270 92 M284 88 Q300 78 316 90 M232 52 Q244 42 256 50', w: 1.3 });
  const fills = [
    'M258 170 L265 96 Q267 82 257 70 L273 74 Q281 92 279 170 Z',
    `${circle(452, 80, 7, 12)} M443 117 Q440 96 447 89 L457 89 Q463 96 461 118 Z`,
    `${circle(480, 78, 7, 12)} M472 117 L477 88 L484 88 L494 117 Z M474 76 Q472 94 468 100 L476 88 Z`,
  ];
  const whites = [
    'M206 80 Q194 50 228 40 Q240 14 276 22 Q308 8 324 34 Q356 40 346 68 Q354 94 322 94 Q290 106 264 94 Q228 102 206 80 Z',
    circle(575, 46, 32, 28),
  ];
  const rand = rng(5);
  const petals = [];
  for (let k = 0; k < 18; k++) petals.push(ellipse(340 + rand() * 200, 18 + rand() * 84, 4.5, 2.4, rand() * Math.PI, 8));
  whites.push(petals.join(' '));
  return panelArt(PANELS.last, { fills, whites, strokes });
}

function pagePaths() {
  const { left, right, bottom, top } = PAGE;
  const sheet = poly(
    clipProject([P2(left, top), P2(right, top), P2(right, bottom + FOLD), P2(right - FOLD, bottom), P2(left, bottom)]),
  );
  const under = poly(clipProject([P2(left, top - 6, -1.5), P2(right + 6, top - 6, -1.5), P2(right + 6, bottom - 6, -1.5), P2(left, bottom - 6, -1.5)]));
  // The desk the pages lie on, dark wood fading into the night.
  const desk = poly(clipProject([P2(-4000, top + 80, -3), P2(3000, top + 80, -3), P2(3000, -3000, -3), P2(-4000, -3000, -3)]));
  const a = P2(right - FOLD, bottom);
  const b = P2(right, bottom + FOLD);
  const c = P2(right - FOLD, bottom + FOLD, 9);
  const flap = poly(clipProject([a, b, c]));
  const flapShadow = poly(clipProject([a, b, P2(right - FOLD - 6, bottom + FOLD + 5, 0.3)]));
  const foldLine = line([W(a.x, a.y, 0.5), W(b.x, b.y, 0.5)]);
  const edges =
    line([W(left, top, 0.5), W(right, top, 0.5), W(right, bottom + FOLD, 0.5)]) +
    ' ' +
    line([W(right - FOLD, bottom, 0.5), W(left, bottom, 0.5)]);
  const frame = (p) => [
    { x: p.x0, y: p.y0 },
    { x: p.x1, y: p.y0 },
    { x: p.x1, y: p.y1 },
    { x: p.x0, y: p.y1 },
  ];
  const frames = Object.values(PANELS).map((p) => planePoly(frame(p))).join(' ');
  const arts = [skyArt(), eyeArt(), sparkArt(), lastArt()];
  const art = { fill: [], white: [], strokes: [], back: [] };
  for (const x of arts) for (const k of Object.keys(art)) art[k].push(...x[k]);
  // Group the pen lines by width so the file stays small.
  const group = (list) => {
    const byWidth = new Map();
    for (const s of list) {
      if (!s.d) continue;
      if (!byWidth.has(s.w)) byWidth.set(s.w, []);
      byWidth.get(s.w).push(s.d);
    }
    return [...byWidth].map(([w, ds]) => ({ w, d: ds.join(' ') }));
  };
  return {
    sheet,
    under,
    desk,
    flap,
    flapShadow,
    foldLine,
    edges,
    frames,
    frameWidth: f2(2.2 * scaleAt(-150, 240)),
    fill: art.fill.filter(Boolean).join(' '),
    white: art.white.filter(Boolean).join(' '),
    strokes: group(art.strokes),
    back: group(art.back),
  };
}

// ---------------------------------------------------------------- the signature
//
// An invented signature in a romantic hand, in the foreground: a tall curled
// capital and a few joined small letters, then the line turns into a
// heartbeat as on a cardiogram (a small bump, a sharp spike up and a deep
// plunge, a gentle wave) and ends in a heart drawn in one stroke, whose exit
// hairline rises into the nib. It spells no real name. Drawn like a pointed
// pen: thick on downstrokes, hairline on upstrokes.

function catmull(points, steps = 10) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a, b, cc, d) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
      out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
function penWidths(pts) {
  const n = pts.length - 1;
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const down = clamp(-dy / len); // page y points up
    const t = i / n;
    const taper = Math.min(1, t / 0.03, (1 - t) / 0.06);
    return (1.1 + 9.5 * Math.pow(down, 1.4)) * clamp(taper, 0.15, 1);
  });
}
function smoothWidths(w, passes = 3) {
  let cur = w;
  for (let k = 0; k < passes; k++) cur = cur.map((x, i) => (cur[Math.max(0, i - 1)] + 2 * x + cur[Math.min(cur.length - 1, i + 1)]) / 4);
  return cur;
}
function ribbon(pts, widths) {
  const left = [];
  const right = [];
  const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const w = widths[i] / 2;
    left.push({ x: pts[i].x - (dy / len) * w, y: pts[i].y + (dx / len) * w });
    right.push({ x: pts[i].x + (dy / len) * w, y: pts[i].y - (dx / len) * w });
  }
  return [...left, ...right.reverse()];
}

const BASE = -22; // the signature's baseline on the page
const XH = 24; // its x-height

/**
 * Catmull-Rom through `points`, keeping sharp corners where a point has
 * `c: true` (the spikes of the heartbeat).
 */
function spline(points, steps) {
  const out = [];
  let run = [points[0]];
  for (let i = 1; i < points.length; i++) {
    run.push(points[i]);
    if (points[i].c || i === points.length - 1) {
      const seg = run.length > 2 ? catmull(run, steps) : run;
      out.push(...(out.length ? seg.slice(1) : seg));
      run = [points[i]];
    }
  }
  return out;
}

/** The signature's single pen stroke. */
function signatureStroke() {
  const P = (x, y, c = false) => ({ x, y, c });
  // Capital: a curl at the top, a swelling downstroke, a loop at the foot
  // that sweeps into the small letters.
  const pts = [
    P(-292, 24), P(-298, 40), P(-314, 48), P(-328, 43), P(-328, 32), P(-316, 26),
    P(-308, 14), P(-314, -10), P(-328, -34), P(-346, -46), P(-358, -38), P(-352, -24),
    P(-332, -22), P(-310, -24), P(-296, -20),
  ];
  let x = -292;
  const loop = (h, w = 24, r = 8) => {
    for (let k = 1; k <= 12; k++) {
      const t = (k / 12) * Math.PI * 2;
      pts.push(P(x + (w * t) / (2 * Math.PI) - r * Math.sin(t), BASE + (h / 2) * (1 - Math.cos(t))));
    }
    x += w;
  };
  const arch = (h, w = 18) => {
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      pts.push(P(x + w * t, BASE + h * Math.sin(Math.PI * Math.pow(t, 0.75))));
    }
    x += w;
  };
  loop(XH);
  loop(66, 26, 9);
  arch(XH);
  loop(XH);
  // The heartbeat: flat, a small P bump, the spike (Q, R, S), back to the
  // line, the T wave.
  x += 6;
  pts.push(
    P(x + 8, BASE - 1), P(x + 16, BASE, true),
    P(x + 22, BASE + 9), P(x + 28, BASE, true),
    P(x + 33, BASE, true), P(x + 37, BASE - 7, true),
    P(x + 45, BASE + 74, true),
    P(x + 54, BASE - 46, true),
    P(x + 60, BASE, true), P(x + 66, BASE, true),
    P(x + 74, BASE + 14), P(x + 84, BASE + 2), P(x + 92, BASE, true),
  );
  x += 92;
  // A heart in one stroke: up the left lobe as a hairline, over the top, a
  // dip, the right lobe swelling down to the point; then the exit hairline
  // that rises into the nib at the origin.
  const hx = x + 22;
  pts.push(
    P(hx - 16, BASE + 8), P(hx - 22, BASE + 26), P(hx - 16, BASE + 40), P(hx - 6, BASE + 40),
    P(hx, BASE + 30, true),
    P(hx + 6, BASE + 40), P(hx + 17, BASE + 40), P(hx + 22, BASE + 26), P(hx + 14, BASE + 6),
    P(hx, BASE - 16, true),
    P(hx + 10, BASE - 18), P(-10, BASE - 10), P(-4, -8), P(0, 0),
  );
  // Move the name toward the nib; the exit hairline keeps its end at the tip.
  const n = pts.length;
  return spline(pts.map((q, i) => (i < n - 3 ? { ...q, x: q.x + 34 } : q)), 7);
}

function signaturePaths() {
  const stroke = signatureStroke();
  const widths = smoothWidths(penWidths(stroke), 2);
  // Draw the ribbon in short overlapping pieces: one long self-crossing
  // outline would leave holes where the loops cross.
  const pieces = [];
  const step = 5;
  for (let i = 0; i < stroke.length - 1; i += step) {
    const j = Math.min(stroke.length - 1, i + step + 1);
    pieces.push(planePoly(ribbon(stroke.slice(i, j + 1), widths.slice(i, j + 1)), 0.5));
  }
  // Runs along the thick strokes: a wet gloss, and where the distant lights
  // land on the ink.
  const gloss = [];
  const thick = [];
  let g = [];
  let t = [];
  for (let i = 0; i <= stroke.length; i++) {
    const w = i < stroke.length ? widths[i] : 0;
    if (w > 5) g.push({ x: stroke[i].x - 1, y: stroke[i].y + 1.1 });
    else if (g.length) {
      if (g.length > 3) gloss.push(planeLine(g, 0.6));
      g = [];
    }
    if (w > 6) t.push(stroke[i]);
    else if (t.length) {
      if (t.length > 3) thick.push(t);
      t = [];
    }
  }
  return { body: pieces.join(' '), gloss: gloss.join(' '), thick, pool: W(0, 0, 0.5) };
}

// ---------------------------------------------------------------- SVG parts

const SCENE = (() => {
  const nib = nibGeometry();
  const lines = LIGHTS.map((_, i) => lightStreak(i));
  const keyLine = reflectionLine(KEY, 120);
  return {
    nib,
    lines,
    keyLine,
    engraving: engravingPaths(),
    details: nibDetails(),
    outline: nibOutline(),
    shadow: nibShadow(),
    page: pagePaths(),
    sig: signaturePaths(),
    tip: project(v3(0, 0, 0)),
    lightsOnScreen: LIGHTS.map((l) => project(l.p)),
    vanishing: project(v3(-80, 1e7, 0)),
  };
})();

/**
 * A reflection line whose brightness changes along it: consecutive segments
 * of similar brightness share one path, so the file stays small.
 */
function intensityStrokes(pts, color, width, cls) {
  const LEVELS = 6;
  const buckets = new Map();
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const s = (a.s + b.s) / 2;
    if (s < 0.04) continue;
    // Wider toward the viewer: the curl is larger there.
    const w = Math.round(width * (0.5 + (a.u / UMAX) * 1.4) * 2) / 2;
    const level = Math.ceil(clamp(s) * LEVELS);
    const key = `${level}|${w}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(`M${pt(a)} L${pt(b)}`);
  }
  const out = [...buckets].map(([key, segs]) => {
    const [level, w] = key.split('|');
    return `<path d="${segs.join(' ')}" stroke-width="${w}" stroke-opacity="${f2(level / LEVELS)}"/>`;
  });
  return `<g class="${cls}" stroke="${color}" stroke-linecap="round" fill="none">${out.join('')}</g>`;
}

function defs(id) {
  const lightDefs = LIGHTS.map(
    (l, i) => `<radialGradient id="${id}-bokeh${i}">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/>
      <stop offset="0.25" stop-color="${l.color}" stop-opacity="0.9"/>
      <stop offset="0.7" stop-color="${l.color}" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${l.color}" stop-opacity="0"/>
    </radialGradient>`,
  ).join('');
  const vp = SCENE.vanishing;
  return `<defs>
    <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#040908"/>
      <stop offset="0.55" stop-color="#0b1a1f"/>
      <stop offset="1" stop-color="#16242c"/>
    </linearGradient>
    <radialGradient id="${id}-glow" cx="${f(vp.x)}" cy="${f(vp.y)}" r="260" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#3a4b63" stop-opacity="0.75"/>
      <stop offset="0.4" stop-color="#20333a" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#0b1414" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id}-paper" x1="0" y1="0" x2="512" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#b9b1a0"/>
      <stop offset="0.45" stop-color="#e6dfcf"/>
      <stop offset="1" stop-color="#f3eee2"/>
    </linearGradient>
    <linearGradient id="${id}-flapfill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7f2e7"/>
      <stop offset="1" stop-color="#cfc6b3"/>
    </linearGradient>
    <linearGradient id="${id}-prism" x1="0" y1="0" x2="${f(HOLO_DIR.x * 6)}" y2="${f(HOLO_DIR.y * 6)}" gradientUnits="userSpaceOnUse">
      ${Array.from({ length: 6 }, (_, k) =>
        HOLO.map((c, j) => `<stop offset="${f2((k + j / HOLO.length) / 6)}" stop-color="${c}"/>`).join('')).join('')}
      <stop offset="1" stop-color="${HOLO[0]}"/>
    </linearGradient>
    <linearGradient id="${id}-holosweep" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.3" stop-color="#ff9fc0" stop-opacity="0.45"/>
      <stop offset="0.45" stop-color="#fff3d6" stop-opacity="0.85"/>
      <stop offset="0.6" stop-color="#9cf2c6" stop-opacity="0.5"/>
      <stop offset="0.75" stop-color="#8fc3ff" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <mask id="${id}-holomask" maskUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640" >
      <use href="#${id}-art1" fill="#ffffff" stroke="#ffffff"/>
      <use href="#${id}-whites" fill="#000000"/>
      <use href="#${id}-art2" stroke="#ffffff"/>
      <use href="#${id}-sigpath" fill="#ffffff"/>
    </mask>
    <radialGradient id="${id}-lamp" cx="250" cy="250" r="330" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fffaf0" stop-opacity="0.25"/>
      <stop offset="0.55" stop-color="#fffaf0" stop-opacity="0"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.5"/>
    </radialGradient>
    <linearGradient id="${id}-street" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d1719"/>
      <stop offset="1" stop-color="#050a0a"/>
    </linearGradient>
    <filter id="${id}-grain" filterUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.9  0 0 0 0 0.95  0 0 0 0 0.92  0 0 0 0.55 -0.18"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter>
    <filter id="${id}-blur2" filterUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640"><feGaussianBlur stdDeviation="2"/></filter>
    <filter id="${id}-blur4" filterUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="${id}-blur8" filterUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="${id}-soft" filterUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640"><feGaussianBlur stdDeviation="1.1"/></filter>
    <clipPath id="${id}-nib"><path d="${SCENE.outline}"/></clipPath>
    <path id="${id}-sigpath" d="${SCENE.sig.body}"/>
    <path id="${id}-whites" d="${SCENE.page.white}"/>
    <clipPath id="${id}-sig"><use href="#${id}-sigpath"/></clipPath>
    <clipPath id="${id}-pageclip"><path d="${SCENE.page.sheet}"/></clipPath>
    <linearGradient id="${id}-sweep" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.35" stop-color="#ffcf7a" stop-opacity="0.18"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.5"/>
      <stop offset="0.65" stop-color="#7cc8ff" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.goldGlint}"/>
      <stop offset="0.18" stop-color="${C.goldLight}"/>
      <stop offset="0.42" stop-color="${C.goldDeep}"/>
      <stop offset="0.6" stop-color="${C.gold}"/>
      <stop offset="0.78" stop-color="${C.goldLight}"/>
      <stop offset="1" stop-color="${C.goldDeep}"/>
    </linearGradient>
    ${lightDefs}
  </defs>`;
}

/** Light `i`'s brightness (0..1 of its flicker) at loop time t (0..1). */
function lightLevel(i, t) {
  const l = LIGHTS[i];
  const c = Math.cos(2 * Math.PI * (l.speed * t + l.phase));
  return 1 - l.amp * (0.5 - 0.5 * c);
}

/**
 * The artwork on a 512 × 512 canvas. `frame.t` is the time through the loop
 * (0..1): it sets each light's level and the sweep across the nib. The
 * animated SVG drives the same groups with CSS instead.
 */
function art(id, frame) {
  const s = SCENE;
  const lightOpacity = (i) => (frame ? f2(lightLevel(i, frame.t)) : 1);
  const sweepX = frame ? f(-140 + 520 * ((frame.t * 1) % 1)) : 120;

  // Background: night sky and the glow where the street disappears.
  const bg = `<rect width="512" height="512" fill="url(#${id}-sky)"/>
    <rect width="512" height="512" fill="url(#${id}-glow)"/>`;

  // Distant lights: soft bokeh discs, larger when farther out of focus, and
  // their long reflections on the wet street.
  const lights = LIGHTS.map((l, i) => {
    const p = s.lightsOnScreen[i];
    const r = l.r;
    // Renderers choke on a faded layer that lies wholly off the canvas.
    if (p.x < -r || p.x > 512 + r || p.y < -r || p.y > 512 + r) return '';
    return `<g class="pp-l${i}" opacity="${lightOpacity(i)}">
      <circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r * 3.2)}" fill="${l.color}" opacity="0.22" filter="url(#${id}-blur8)"/>
      <circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r * 1.2)}" fill="url(#${id}-bokeh${i})"/>
    </g>`;
  }).join('');

  // The manga page: the stack under it, the sheet, its panels and the
  // folded corner.
  const p = s.page;
  const page = `<path d="${p.desk}" fill="#1c1410"/>
    <path d="${p.desk}" fill="url(#${id}-lamp)"/>
    <path d="${p.desk}" fill="#ffffff" filter="url(#${id}-grain)" opacity="0.12"/>
    <path d="${p.under}" fill="#a39b8a"/>
    <path d="${p.under}" fill="url(#${id}-lamp)"/>
    <path d="${p.sheet}" fill="#000000" opacity="0.5" filter="url(#${id}-blur4)" transform="translate(3 4)"/>
    <path d="${p.sheet}" fill="url(#${id}-paper)"/>
    <g clip-path="url(#${id}-pageclip)">
      <path d="${p.sheet}" fill="#ffffff" filter="url(#${id}-grain)" opacity="0.35"/>
      <g fill="${INK}" stroke="${INK}">
        <g id="${id}-art1">
          <path d="${p.fill}" stroke="none"/>
          <g fill="none" stroke-linecap="round">
            ${p.back.map((q) => `<path d="${q.d}" stroke-width="${q.w}"/>`).join('')}
          </g>
        </g>
      </g>
      <use href="#${id}-whites" fill="#f6f1e6"/>
      <g stroke="${INK}">
        <g id="${id}-art2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <use href="#${id}-whites" stroke-width="0.7"/>
          ${p.strokes.map((q) => `<path d="${q.d}" stroke-width="${q.w}"/>`).join('')}
          <path d="${p.frames}" stroke-width="${p.frameWidth}" stroke-linejoin="miter"/>
        </g>
      </g>
      <path d="${p.sheet}" fill="url(#${id}-lamp)"/>
    </g>
    <path d="${p.edges}" fill="none" stroke="#fffaf0" stroke-width="1" opacity="0.6"/>
    <path d="${p.flapShadow}" fill="#000000" opacity="0.35" filter="url(#${id}-blur2)"/>
    <path d="${p.flap}" fill="url(#${id}-flapfill)"/>
    <path d="${p.flap}" fill="url(#${id}-lamp)"/>
    <path d="${p.foldLine}" fill="none" stroke="#fffdf6" stroke-width="1.2" opacity="0.9"/>`;

  // The signature: wet black ink, a gloss along its thick strokes and the
  // distant lights caught on it.
  const sig = s.sig;
  const sigLights = LIGHTS.map((l, i) => {
    const run = sig.thick[i % Math.max(1, sig.thick.length)];
    if (!run) return '';
    const k = Math.floor(run.length * (0.2 + 0.08 * (i % 3)));
    const seg = run.slice(k, Math.min(run.length, k + 6)).map((q) => ({ x: q.x + 1.2, y: q.y - 0.4 }));
    if (seg.length < 2) return '';
    return `<g class="pp-l${i}" opacity="${lightOpacity(i)}">
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="${l.color}" stroke-width="5.1" stroke-linecap="round" opacity="0.9" filter="url(#${id}-soft)"/>
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="${l.color}" stroke-width="1.9" stroke-linecap="round"/>
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="#ffffff" stroke-width="0.6" stroke-linecap="round" opacity="0.8"/>
    </g>`;
  }).join('');
  const inkLayer = `<use href="#${id}-sigpath" fill="#0b0d10"/>
    <g clip-path="url(#${id}-sig)">
      <path d="${sig.gloss}" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.5"/>
      ${sigLights}
    </g>
    <ellipse cx="${f(sig.pool.x - 1)}" cy="${f(sig.pool.y + 1)}" rx="5.5" ry="2.6" fill="#0b0d10"/>
    <ellipse cx="${f(sig.pool.x - 2.5)}" cy="${f(sig.pool.y)}" rx="2" ry="0.8" fill="#ffffff" opacity="0.6"/>`;

  // The nib: shadow on the page, the metal, engraving, reflections.
  const faces = s.nib
    .map((q) => `<path fill="${q.color}" stroke="${q.color}" d="${poly(clipProject(q.quad))}"/>`)
    .join('');
  const reflections = s.lines
    .map(
      (pts, i) => `<g class="pp-l${i}" opacity="${lightOpacity(i)}">
        <g filter="url(#${id}-blur4)" opacity="0.7">${intensityStrokes(pts, LIGHTS[i].color, 10, '')}</g>
        ${intensityStrokes(pts, LIGHTS[i].color, 4.4, '')}
      </g>`,
    )
    .join('');
  const key = intensityStrokes(s.keyLine, '#ffffff', 3.4, 'pp-key');
  const d = s.details;
  const nibLayer = `<path d="${s.shadow}" fill="#000000" opacity="0.38" filter="url(#${id}-blur8)"/>
    <ellipse cx="${f(s.tip.x + 5)}" cy="${f(s.tip.y + 2)}" rx="9" ry="4" fill="#000000" opacity="0.55" filter="url(#${id}-blur2)"/>
    <g filter="url(#${id}-soft)" clip-path="url(#${id}-nib)" stroke-width="0.6" stroke-linejoin="round">${faces}</g>
    <g clip-path="url(#${id}-nib)">
      <path d="${s.engraving}" fill="none" stroke="#0b1013" stroke-width="0.9" opacity="0.7"/>
      <path d="${s.engraving}" fill="none" stroke="#ffffff" stroke-width="0.5" opacity="0.45" transform="translate(0.6 0.7)"/>
      ${key}
      <g filter="url(#${id}-soft)">${reflections}</g>
      <g class="pp-sweep" transform="translate(${sweepX} 0)">
        <rect x="0" y="-40" width="90" height="600" fill="url(#${id}-sweep)" transform="skewX(-30)"/>
      </g>
      <path d="${d.slit}" fill="none" stroke="#05090a" stroke-width="1.4" stroke-linecap="round"/>
      <path d="${d.slit}" fill="none" stroke="#ffffff" stroke-width="0.5" opacity="0.5" transform="translate(0.8 0.5)"/>
      <path d="${d.hole}" fill="#040708"/>
      <path d="${d.holeLip}" fill="none" stroke="#ffffff" stroke-width="0.8" opacity="0.7"/>
    </g>
    <path d="${s.outline}" fill="none" stroke="#05090a" stroke-width="1" stroke-linejoin="round" opacity="0.7"/>
    <circle cx="${f(s.tip.x)}" cy="${f(s.tip.y)}" r="1.6" fill="#ffffff" opacity="0.9"/>`;

  // The hologram: a prism that drifts across everything drawn on the page,
  // the panels and the signature alike.
  const ht = frame ? frame.t : STILL.t;
  const holo = `<g clip-path="url(#${id}-pageclip)"><g mask="url(#${id}-holomask)">
      <g class="pp-holo" transform="translate(${f(-HOLO_DIR.x * ht)} ${f(-HOLO_DIR.y * ht)})" opacity="0.42">
        <rect x="-60" y="-140" width="760" height="720" fill="url(#${id}-prism)"/>
      </g>
      <g class="pp-sweep" transform="translate(${sweepX} 0)">
        <rect x="0" y="-40" width="150" height="600" fill="url(#${id}-holosweep)" transform="skewX(-30)"/>
      </g>
    </g></g>`;

  return `${bg}${lights}${page}${inkLayer}${holo}${nibLayer}`;
}

// The rounded square and its gold border.
const R_OUT = 112;
function frameDefs(id) {
  return `<clipPath id="${id}-tipshade"><circle cx="${f(SCENE.tip.x)}" cy="${f(SCENE.tip.y)}" r="70"/></clipPath>
    <clipPath id="${id}-square"><rect x="14" y="14" width="484" height="484" rx="${R_OUT - 12}"/></clipPath>`;
}
function goldBorder(id) {
  return `<rect x="6" y="6" width="500" height="500" rx="${R_OUT - 4}" fill="none" stroke="url(#${id}-gold)" stroke-width="12"/>
  <rect x="0.75" y="0.75" width="510.5" height="510.5" rx="${R_OUT}" fill="none" stroke="${C.goldShadow}" stroke-width="1.5" opacity="0.9"/>
  <rect x="12.5" y="12.5" width="487" height="487" rx="${R_OUT - 11}" fill="none" stroke="${C.goldShadow}" stroke-width="1.5"/>
  <rect x="2.6" y="2.6" width="506.8" height="506.8" rx="${R_OUT - 2}" fill="none" stroke="${C.goldGlint}" stroke-width="0.8" opacity="0.6"/>`;
}

const ANIMATION_CSS = (() => {
  const rules = LIGHTS.map((l, i) => {
    const dur = LOOP_SECONDS / l.speed;
    const low = f2(1 - l.amp);
    // Start at the same point of the cycle as the static frame and the GIF.
    const delay = f2(-((l.phase + 0.5) % 1) * dur);
    return `.pp-l${i} { animation: pp-f${i} ${dur}s ease-in-out ${delay}s infinite; }
    @keyframes pp-f${i} { 0%, 100% { opacity: 1; } 50% { opacity: ${low}; } }`;
  }).join('\n    ');
  return `<style>
    ${rules}
    .pp-sweep { animation: pp-sweep ${LOOP_SECONDS}s linear infinite; }
    .pp-holo { animation: pp-holo ${LOOP_SECONDS}s linear infinite; }
    @keyframes pp-holo { from { transform: translate(0px, 0px); } to { transform: translate(${-HOLO_DIR.x}px, ${-HOLO_DIR.y}px); } }
    @keyframes pp-sweep { from { transform: translate(-140px, 0px); } to { transform: translate(380px, 0px); } }
    @media (prefers-reduced-motion: reduce) {
      ${LIGHTS.map((_, i) => `.pp-l${i}`).join(', ')}, .pp-sweep, .pp-holo { animation: none; }
    }
  </style>`;
})();

const STILL = { t: 0.62 };

/** Icon with the gold rounded-square frame ("any" purpose, favicon, in-app logo). */
export function roundSvg({ id = 'pp', frame = STILL, animated = false } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${animated ? ANIMATION_CSS : ''}
  ${defs(id).replace('</defs>', `${frameDefs(id)}</defs>`)}
  <g clip-path="url(#${id}-square)">${art(id, animated ? null : frame)}</g>
  ${goldBorder(id)}
</svg>
`;
}

/**
 * Full-bleed square for maskable icons: the platform crops it to its own
 * shape, so it carries no border and the nib tip sits inside the safe zone.
 */
export function squareSvg({ id = 'ppm', frame = STILL } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${defs(id).replace('</defs>', `${frameDefs(id)}</defs>`)}
  <g transform="translate(256 256) scale(1.04) translate(-256 -256)">${art(id, frame)}</g>
</svg>
`;
}

/**
 * Apple touch icon: iOS rounds the corners itself, so the gold border runs
 * along that curve and the corners are filled with gold instead of left clear.
 */
export function appleSvg({ id = 'ppa', frame = STILL } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${defs(id).replace('</defs>', `${frameDefs(id)}</defs>`)}
  <rect width="512" height="512" fill="${C.goldDeep}"/>
  <g clip-path="url(#${id}-square)">${art(id, frame)}</g>
  ${goldBorder(id)}
</svg>
`;
}

/** Frame `i` of `n` of the loop, matching the CSS animation. */
const loopFrame = (i, n) => ({ t: i / n });

async function main() {
  const round = roundSvg();
  const square = squareSvg();
  const apple = appleSvg();
  writeFileSync('public/icon.svg', round);
  writeFileSync('public/favicon.svg', round);
  writeFileSync('public/icon-maskable.svg', square);
  writeFileSync('public/icon-animated.svg', roundSvg({ id: 'ppx', animated: true }));

  let Resvg;
  try {
    ({ Resvg } = await import('@resvg/resvg-js'));
  } catch {
    console.log('SVG written to public/. To render the PNGs (and the GIF), run once:');
    console.log('  npm install --no-save @resvg/resvg-js && npm run icons -- --gif');
    return;
  }
  const render = (svg, size, background) =>
    new Resvg(svg, { fitTo: { mode: 'width', value: size }, background }).render().asPng();
  const out = [
    [round, 64, 'pwa-64x64.png'],
    [round, 192, 'pwa-192x192.png'],
    [round, 512, 'pwa-512x512.png'],
    [square, 192, 'maskable-icon-192x192.png'],
    [square, 512, 'maskable-icon-512x512.png'],
    [apple, 180, 'apple-touch-icon-180x180.png'],
  ];
  for (const [svg, size, name] of out) writeFileSync(`public/${name}`, render(svg, size));
  writeFileSync('docs/identidad-visual/icono-512.png', render(round, 512));
  console.log('Icons written to public/');

  if (!process.argv.includes('--gif')) return;
  const n = 40;
  const dir = mkdtempSync(join(tmpdir(), 'pp-gif-'));
  try {
    const files = [];
    for (let i = 0; i < n; i++) {
      const file = join(dir, `f${String(i).padStart(3, '0')}.png`);
      writeFileSync(file, render(roundSvg({ id: `g${i}`, frame: loopFrame(i, n) }), 384, '#0a1412'));
      files.push(file);
    }
    const delay = String(Math.round((LOOP_SECONDS * 100) / n)); // centiseconds
    // One shared 256-colour palette for every frame keeps the metal smooth;
    // an ordered dither stays put from frame to frame, so the GIF stays small.
    const palette = join(dir, 'palette.png');
    execFileSync('convert', [...files, '+append', '-colors', '256', '-unique-colors', palette]);
    execFileSync('convert', [
      '-delay', delay, '-loop', '0', ...files,
      '-ordered-dither', 'o8x8,32', '-remap', palette,
      '-layers', 'OptimizeTransparency', 'docs/identidad-visual/icono-animado.gif',
    ]);
    console.log('GIF written to docs/identidad-visual/icono-animado.gif');
  } catch (err) {
    console.log('Could not write the GIF (needs ImageMagick `convert`):', err.message);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
