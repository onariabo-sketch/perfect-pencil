// Generates the Perfect Pencil app icon: a rounded square with a gold border,
// framing a night street seen in perspective. A silver manga G-pen nib with an
// engraved (guilloché) pattern comes toward the viewer from outside the frame
// and touches a concrete wall, where it has just drawn a glossy graffiti-style
// ink stroke. The "hologram" is the reflection of distant coloured lights:
// the lights glow down the street, and they reflect on the chrome of the nib,
// on the wet ink and on the wet pavement.
//
// The scene is modelled in 3D (wall plane, street plane, a curled metal sheet
// for the nib) and projected with a pinhole camera, so the perspective is
// real: the wall recedes to a vanishing point and the nib grows as it nears
// the viewer.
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
// World: the wall is the plane z = 0 (x to the right along the wall, y up,
// z toward the viewer), topped at WALL_TOP; beyond it, far away, the city's
// lights. The nib tip touches the wall at the origin.

const CAM = v3(250, 120, 430);
const LOOK = v3(-90, 40, 0);
const FOCAL = 520;
const FWD = norm(sub(LOOK, CAM));
const RIGHT = norm(cross(FWD, v3(0, 1, 0)));
const UP = cross(RIGHT, FWD);
const CENTER = { x: 190, y: 250 };
const WALL_TOP = 150;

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

// Distant lights over the wall: the city at night, out of focus. Their
// colours are the brand's prism plus gold and jade. `at` is where each one
// sits on screen and `dist` how far away it is; `amp` and `speed` drive the
// flicker (speed is cycles per loop, so the GIF loops without a seam).
const LIGHTS = [
  { at: [52, 120], dist: 9000, color: '#ff8fab', r: 20, amp: 0.55, speed: 1, phase: 0.1 },
  { at: [118, 86], dist: 12000, color: '#ffcf7a', r: 24, amp: 0.25, speed: 1, phase: 0.55 },
  { at: [96, 150], dist: 15000, color: '#7cc8ff', r: 15, amp: 0.6, speed: 2, phase: 0.3 },
  { at: [190, 64], dist: 11000, color: '#9cf2c6', r: 17, amp: 0.45, speed: 1, phase: 0.8 },
  { at: [30, 70], dist: 14000, color: '#b79bff', r: 14, amp: 0.6, speed: 2, phase: 0.05 },
  { at: [160, 120], dist: 18000, color: '#f7c873', r: 11, amp: 0.35, speed: 1, phase: 0.35 },
  { at: [250, 40], dist: 16000, color: '#3fb894', r: 12, amp: 0.5, speed: 1, phase: 0.65 },
].map((l) => ({ ...l, p: unproject(l.at[0], l.at[1], l.dist) }));

// Key light (a street lamp above, behind the viewer's left shoulder).
const KEY = norm(v3(-0.5, 0.62, 0.62));

// ---------------------------------------------------------------- the nib

// Half-width of the nib along its axis (u = distance from the tip): the
// G-pen's long point, the shoulder notches, then the body that leaves the
// frame. Units match the world.
const NIB_LEN = 520;
const NIB_SCALE = 2; // the nib is drawn larger than life next to the ink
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
const AXIS = norm(add(add(mul(RIGHT, 0.6), mul(UP, 0.72)), mul(FWD, -0.36)));
const ROLL = 0.42; // radians around the axis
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
const NIB_LIFT = 1.2; // the tip just touches the wall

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

// Chrome: what the metal reflects. Above the horizon a dark sky with a bright
// band near it (the lit street far away), below it the dark street.
function environment(r) {
  // Night sky, darker overhead; a band of city glow at the horizon; the
  // street lamp as a broad soft lobe; the dark wall and ground below.
  let lum = r.y > 0 ? mix(0.34, 0.14, Math.pow(clamp(r.y / 0.8), 0.7)) : mix(0.2, 0.06, Math.pow(clamp(-r.y / 0.6), 0.6));
  lum += 0.55 * Math.exp(-Math.pow((r.y - 0.04) / 0.07, 2));
  lum += 0.45 * Math.pow(clamp(dot(r, KEY)), 5);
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

/** The nib's shadow on the wall, from the street lamp. */
function nibShadow() {
  const d = mul(KEY, -1); // the way the lamp light travels
  const onWall = (p) => {
    const t = -p.z / d.z;
    return project(add(p, mul(d, t)));
  };
  const left = [];
  const right = [];
  for (let i = 0; i <= 60; i++) {
    const u = UMAX * (i / 60);
    left.push(onWall(nibPoint(u, -halfWidth(u))));
    right.push(onWall(nibPoint(u, halfWidth(u))));
  }
  return poly([...left, ...right.reverse()]);
}

// ---------------------------------------------------------------- the wall

const W = (x, y, z = 0) => project(v3(x, y, z));

function wallPaths() {
  const far = -60000;
  const P = v3;
  const low = -3000;
  const wall = poly(clipProject([P(far, WALL_TOP, 0), P(4000, WALL_TOP, 0), P(4000, low, 0), P(far, low, 0)]));
  const seg = (a, b) => {
    const s = clipSegment(a, b);
    return s ? line(s) : '';
  };
  // Concrete panels: vertical joints and one horizontal joint.
  const joints = [];
  for (const x of [-1260, -660, -160, 340, 840]) joints.push(seg(P(x, WALL_TOP, 0), P(x, low, 0)));
  joints.push(seg(P(far, -120, 0), P(4000, -120, 0)));
  const top = seg(P(far, WALL_TOP, 0), P(4000, WALL_TOP, 0));
  return { wall, joints: joints.join(' '), top };
}

// ---------------------------------------------------------------- the ink

function cubic(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

// The stroke in wall coordinates (x, y on the wall). Two linked curves make a
// bold wave, thick in the middle and sharp at both ends, like a tag drawn with
// full confidence; it ends at the nib tip.
const STROKE = [
  [{ x: -400, y: -60 }, { x: -370, y: 170 }, { x: -200, y: 165 }, { x: -165, y: 15 }],
  [{ x: -165, y: 15 }, { x: -130, y: -150 }, { x: -18, y: -130 }, { x: 0, y: 0 }],
];

function strokeCenter(n = 64) {
  const pts = [];
  for (let s = 0; s < STROKE.length; s++) {
    for (let i = s ? 1 : 0; i <= n; i++) pts.push(cubic(...STROKE[s], i / n));
  }
  return pts;
}

function strokeWidth(t) {
  // Fast attack, a full belly, a second swell, then a sharp exit at the tip.
  const belly = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.9);
  return 1.2 + 38 * belly;
}

/** The ink stroke as a closed outline in wall coordinates. */
function strokeOutline(grow = 0) {
  const c = strokeCenter();
  const left = [];
  const right = [];
  const n = c.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(n, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const w = strokeWidth(i / n) + grow;
    left.push({ x: c[i].x - (dy / len) * w, y: c[i].y + (dx / len) * w, t: i / n });
    right.push({ x: c[i].x + (dy / len) * w, y: c[i].y - (dx / len) * w, t: i / n });
  }
  return { left, right, center: c };
}

const wallPoly = (pts, dx = 0, dy = 0) => poly(pts.map((p) => W(p.x + dx, p.y + dy, 0.5)));
const wallLine = (pts, dx = 0, dy = 0) => line(pts.map((p) => W(p.x + dx, p.y + dy, 0.5)));

function inkPaths() {
  const o = strokeOutline();
  const outline = [...o.left, ...o.right.slice().reverse()];
  const body = wallPoly(outline);
  // Graffiti block extrusion: the letterform pushed back and down.
  // The outline swept back by (dx, dy): the shape, its moved copy and a quad
  // per edge, all wound the same way so the union fills without holes.
  const sweep = (dx, dy) => {
    const a = outline.map((p) => W(p.x, p.y, 0.5));
    const b = outline.map((p) => W(p.x + dx, p.y + dy, 0.5));
    const area = (q) => q.reduce((acc, p, i) => {
      const r = q[(i + 1) % q.length];
      return acc + p.x * r.y - r.x * p.y;
    }, 0);
    const wound = (q) => (area(q) < 0 ? q.slice().reverse() : q);
    const parts = [poly(wound(a)), poly(wound(b))];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      parts.push(poly(wound([a[i], a[j], b[j], b[i]])));
    }
    return parts.join(' ');
  };
  const extrude = [
    { k: 2, d: sweep(22, -29) },
    { k: 1, d: sweep(9, -12) },
  ];
  const rim = wallPoly([...strokeOutline(5).left, ...strokeOutline(5).right.slice().reverse()]);
  // Gloss: a highlight riding the upper edge of the stroke.
  const gloss = [];
  for (const p of o.left) {
    if (p.t < 0.06 || p.t > 0.94) continue;
    gloss.push(p);
  }
  const glossPts = gloss.map((p, i) => {
    const c = o.center[Math.round(p.t * (o.center.length - 1))];
    const k = 0.62 + 0.08 * Math.sin(i / 9);
    return { x: mix(c.x, p.x, k), y: mix(c.y, p.y, k) };
  });
  // Drips falling from the lower edge.
  const rand = rng(7);
  const drips = [];
  for (const t of [0.2, 0.42, 0.7, 0.86]) {
    const i = Math.round(t * (o.right.length - 1));
    const a = o.right[i];
    const b = o.left[i];
    const lower = a.y < b.y ? a : b;
    const len = 26 + rand() * 70;
    const w = 5 + rand() * 4;
    const pts = [];
    const end = lower.y + 6 - len;
    const shaft = (s) => w * (0.55 + 0.35 * s);
    for (let k = 0; k <= 16; k++) pts.push({ x: lower.x - shaft(k / 16), y: lower.y + 6 - (k / 16) * len });
    for (let k = 0; k <= 16; k++) {
      const ang = Math.PI * 1.15 + (k / 16) * Math.PI * 0.7;
      pts.push({ x: lower.x + Math.cos(ang) * w * 1.05, y: end + Math.sin(ang) * w * 1.05 });
    }
    for (let k = 16; k >= 0; k--) pts.push({ x: lower.x + shaft(k / 16), y: lower.y + 6 - (k / 16) * len });
    drips.push({ body: wallPoly(pts), tip: W(lower.x - w * 0.35, end - w * 0.2, 0.6) });
  }
  // Overspray: fine speckles around the stroke.
  const specks = [];
  for (let i = 0; i < 160; i++) {
    const c = o.center[Math.floor(rand() * o.center.length)];
    const ang = rand() * Math.PI * 2;
    const dist = 50 + Math.pow(rand(), 1.8) * 70;
    const p = W(c.x + Math.cos(ang) * dist, c.y + Math.sin(ang) * dist, 0.5);
    const r = 0.35 + rand() * 0.9;
    specks.push(`M${f(p.x - r)} ${f(p.y)} a${f2(r)} ${f2(r)} 0 1 0 ${f2(2 * r)} 0 a${f2(r)} ${f2(r)} 0 1 0 ${f2(-2 * r)} 0`);
  }
  return {
    body,
    extrude,
    rim,
    gloss: wallLine(glossPts),
    drips,
    specks: specks.join(' '),
    outlineWall: outline,
    center: o.center,
  };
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
    wall: wallPaths(),
    ink: inkPaths(),
    tip: project(v3(0, 0, 0)),
    lightsOnScreen: LIGHTS.map((l) => project(l.p)),
    vanishing: project(v3(-1e7, 0, 0)),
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
    <linearGradient id="${id}-wall" x1="${f(vp.x)}" y1="0" x2="512" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#0c1514"/>
      <stop offset="0.55" stop-color="#1b2725"/>
      <stop offset="1" stop-color="#2a3633"/>
    </linearGradient>
    <radialGradient id="${id}-lamp" cx="250" cy="250" r="330" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#e3eeea" stop-opacity="0.2"/>
      <stop offset="0.55" stop-color="#e3eeea" stop-opacity="0.05"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.45"/>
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
    <clipPath id="${id}-ink"><path d="${SCENE.ink.body}"/></clipPath>
    <clipPath id="${id}-wallclip"><path d="${SCENE.wall.wall}"/></clipPath>
    <linearGradient id="${id}-inkfill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d2a24"/>
      <stop offset="0.5" stop-color="#04100d"/>
      <stop offset="1" stop-color="#010605"/>
    </linearGradient>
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
      <circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r * 2.6)}" fill="${l.color}" opacity="0.12" filter="url(#${id}-blur8)"/>
      <circle cx="${f(p.x)}" cy="${f(p.y)}" r="${r}" fill="url(#${id}-bokeh${i})"/>
    </g>`;
  }).join('');

  const w = s.wall;
  const wall = `<path d="${w.wall}" fill="url(#${id}-wall)"/>
    <path d="${w.wall}" fill="#ffffff" filter="url(#${id}-grain)" opacity="0.5"/>
    <path d="${w.wall}" fill="url(#${id}-lamp)"/>
    <g clip-path="url(#${id}-wallclip)">
      <path d="${w.joints}" fill="none" stroke="#050b0a" stroke-width="1.6" opacity="0.85"/>
      <path d="${w.joints}" fill="none" stroke="#9fb5af" stroke-width="0.6" opacity="0.18" transform="translate(1.2 0.6)"/>

    </g>
    <path d="${w.top}" fill="none" stroke="#c9d8d3" stroke-width="1.2" opacity="0.4"/>`;

  // The ink: extrusion, overspray, body, drips, gloss and the light it catches.
  const ink = s.ink;
  // Graffiti block letter depth: a dark far face, a lit near face.
  const extrude = ink.extrude
    .map(({ k, d }) => `<path d="${d}" fill="${k === 2 ? '#0a3329' : C.jade}"/>`)
    .join('');
  const drips = ink.drips.map((d) => `<path d="${d.body}" fill="url(#${id}-inkfill)"/>`).join('');
  const dripGlints = ink.drips
    .map((d) => `<circle cx="${f(d.tip.x)}" cy="${f(d.tip.y)}" r="0.9" fill="#ffffff" opacity="0.7"/>`)
    .join('');
  // Where each distant light reflects on the wet ink: soft coloured streaks
  // along the stroke's upper edge, nearer lights brighter.
  const inkLights = LIGHTS.map((l, i) => {
    const n = ink.center.length;
    const from = Math.round(n * (0.12 + 0.1 * i));
    const to = Math.min(n - 3, from + Math.round(n * 0.12));
    const seg = [];
    for (let k = from; k <= to; k++) {
      const c = ink.center[k];
      const o = ink.outlineWall[k];
      seg.push({ x: mix(c.x, o.x, 0.42), y: mix(c.y, o.y, 0.42) });
    }
    return `<g class="pp-l${i}" opacity="${lightOpacity(i)}">
      <path d="${wallLine(seg)}" fill="none" stroke="${l.color}" stroke-width="${f(9 - i * 0.6)}"
        stroke-linecap="round" opacity="0.5" filter="url(#${id}-blur4)"/>
      <path d="${wallLine(seg)}" fill="none" stroke="${l.color}" stroke-width="${f(2.4 - i * 0.15)}"
        stroke-linecap="round" opacity="0.9"/>
    </g>`;
  }).join('');
  const inkLayer = `<path d="${ink.body}" fill="${C.jadeLight}" opacity="0.18" filter="url(#${id}-blur8)"/>
    <path d="${ink.specks}" fill="#06120f" opacity="0.8"/>
    ${extrude}
    <path d="${ink.rim}" fill="none" stroke="${C.jadeGlint}" stroke-width="0.9" opacity="0.35"/>
    ${drips}
    <path d="${ink.body}" fill="url(#${id}-inkfill)"/>
    <g clip-path="url(#${id}-ink)">
      ${inkLights}
      <path d="${ink.gloss}" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.55" filter="url(#${id}-soft)"/>
    </g>
    ${dripGlints}`;

  // The nib: shadow on the wall, the metal, engraving, reflections.
  const faces = s.nib
    .map((q) => `<path fill="${q.color}" stroke="${q.color}" d="${poly(clipProject(q.quad))}"/>`)
    .join('');
  const reflections = s.lines
    .map((pts, i) => `<g class="pp-l${i}" opacity="${lightOpacity(i)}">${intensityStrokes(pts, LIGHTS[i].color, 2.6, '')}</g>`)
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

  return `${bg}${lights}${wall}${inkLayer}${nibLayer}`;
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
    @keyframes pp-sweep { from { transform: translate(-140px, 0px); } to { transform: translate(380px, 0px); } }
    @media (prefers-reduced-motion: reduce) {
      ${LIGHTS.map((_, i) => `.pp-l${i}`).join(', ')}, .pp-sweep { animation: none; }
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

export const _debug = () => SCENE;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
