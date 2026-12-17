// Generates the Perfect Pencil app icon: a rounded square with a gold border,
// framing a manga page seen in perspective on a desk at night. A silver manga
// G-pen nib with an engraved (guilloché) pattern comes toward the viewer from
// outside the frame and is finishing an invented signature in a romantic hand
// on the page, whose corner is folded up. The "hologram" is the reflection of
// distant coloured lights: they glow beyond the page and reflect on the chrome
// of the nib and on the wet ink of the signature.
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

const CAM = v3(250, 120, 430);
const LOOK = v3(-90, 40, 0);
const FOCAL = 520;
const FWD = norm(sub(LOOK, CAM));
const RIGHT = norm(cross(FWD, v3(0, 1, 0)));
const UP = cross(RIGHT, FWD);
const CENTER = { x: 190, y: 250 };
const PAGE_TOP = 128;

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

// Chrome: what the metal reflects. Above the horizon a dark sky with a bright
// band near it (the lit street far away), below it the dark street.
function environment(r) {
  // Night sky, darker overhead; a band of city glow at the horizon; the
  // street lamp as a broad soft lobe; the dark desk and page below.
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
// A manga page lying in the plane z = 0, seen in perspective, with its lower
// right corner folded up. Page coordinates are the plane's (x, y): the page
// runs from PAGE.left to PAGE.right and from PAGE.bottom to PAGE.top.

const W = (x, y, z = 0) => project(v3(x, y, z));
const PAGE = { left: -2400, right: 150, bottom: -138, top: PAGE_TOP };
const FOLD = 62; // size of the folded corner
const P2 = (x, y, z = 0) => v3(x, y, z);
const planePoly = (pts, z = 0.4) => poly(clipProject(pts.map((p) => P2(p.x, p.y, z))));
const planeLine = (pts, z = 0.4) => line(pts.map((p) => W(p.x, p.y, z)));

function pagePaths() {
  const { left, right, bottom, top } = PAGE;
  // The page, missing the corner that is folded up.
  const sheet = poly(
    clipProject([
      P2(left, top),
      P2(right, top),
      P2(right, bottom + FOLD),
      P2(right - FOLD, bottom),
      P2(left, bottom),
    ]),
  );
  // The page underneath, a little shifted: a stack of pages.
  const under = poly(clipProject([P2(left, top - 6, -1.5), P2(right + 7, top - 6, -1.5), P2(right + 7, bottom - 7, -1.5), P2(left, bottom - 7, -1.5)]));
  // The desk the pages lie on, dark wood fading into the night.
  const desk = poly(clipProject([P2(-4000, top - 14, -3), P2(3000, top - 14, -3), P2(3000, -3000, -3), P2(-4000, -3000, -3)]));
  // The folded corner: the corner triangle mirrored over the fold line and
  // lifted off the page, so its back shows.
  const a = P2(right - FOLD, bottom);
  const b = P2(right, bottom + FOLD);
  const c = P2(right - FOLD, bottom + FOLD, 16);
  const flap = poly(clipProject([a, b, c]));
  const flapShadow = poly(clipProject([a, b, P2(right - FOLD - 10, bottom + FOLD + 8, 0.3)]));
  const foldLine = line([W(a.x, a.y, 0.5), W(b.x, b.y, 0.5)]);
  const edges = line([W(left, top, 0.5), W(right, top, 0.5), W(right, bottom + FOLD, 0.5)]) +
    ' ' + line([W(right - FOLD, bottom, 0.5), W(left, bottom, 0.5)]);

  // Panels: black frames with gutters, like a page in progress. The big
  // lower panel is blank, waiting for the signature; the upper ones carry a
  // screentone, speed lines and a soft tone, all abstract.
  const m = 16;
  const gutter = 12;
  const split = 74; // y of the gutter between the rows
  const panels = [
    { x0: -700, x1: -290, y0: split + gutter / 2, y1: top - m, fill: 'tone' },
    { x0: -290 + gutter, x1: -40, y0: split + gutter / 2, y1: top - m, fill: 'speed' },
    { x0: -40 + gutter, x1: right - m, y0: split + gutter / 2, y1: top - m, fill: 'grad' },
    { x0: -700, x1: right - m, y0: bottom + m, y1: split - gutter / 2, fill: 'blank' },
  ];
  const frame = (p) => [
    { x: p.x0, y: p.y0 },
    { x: p.x1, y: p.y0 },
    { x: p.x1, y: p.y1 },
    { x: p.x0, y: p.y1 },
  ];
  const frames = panels.map((p) => planePoly(frame(p)));
  // Screentone: a dot grid in perspective, dots shrinking toward one side.
  const dots = [];
  const tone = panels[0];
  for (let y = tone.y0 + 6; y < tone.y1 - 3; y += 9) {
    for (let x = tone.x0 + 6 + ((y / 9) % 2) * 4.5; x < tone.x1 - 3; x += 9) {
      const k = clamp((x - tone.x0) / (tone.x1 - tone.x0));
      const r = 1.1 + 2.4 * k;
      const c = W(x, y, 0.45);
      const e = W(x + r, y, 0.45);
      const rx = Math.abs(e.x - c.x);
      if (rx < 0.25) continue;
      const ry = rx * 0.82;
      dots.push(`M${f(c.x - rx)} ${f(c.y)}a${f2(rx)} ${f2(ry)} 0 1 0 ${f2(2 * rx)} 0a${f2(rx)} ${f2(ry)} 0 1 0 ${f2(-2 * rx)} 0`);
    }
  }
  // Speed lines converging on a point inside the panel.
  const speed = [];
  const sp = panels[1];
  const focus = { x: sp.x1 - 30, y: (sp.y0 + sp.y1) / 2 };
  const rand = rng(11);
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    const edge = t < 0.5 ? { x: mix(sp.x0, sp.x1, t * 2), y: sp.y1 } : { x: sp.x0, y: mix(sp.y1, sp.y0, (t - 0.5) * 2) };
    const len = 0.45 + rand() * 0.3;
    speed.push(planeLine([edge, { x: mix(edge.x, focus.x, len), y: mix(edge.y, focus.y, len) }]));
  }
  return {
    sheet,
    under,
    desk,
    flap,
    flapShadow,
    foldLine,
    edges,
    frames: frames.join(' '),
    dots: dots.join(' '),
    speed: speed.join(' '),
    grad: planePoly(frame(panels[2])),
    gradFrom: W(panels[2].x0, panels[2].y1),
    gradTo: W(panels[2].x1, panels[2].y0),
  };
}

// ---------------------------------------------------------------- the signature
//
// An invented signature in a romantic hand: a tall curled capital whose foot
// runs on into a long underline, then a run of flowing joined small letters
// whose exit stroke ends under the nib.
// It spells no real name. Drawn like a pointed pen: thick on downstrokes,
// hairline on upstrokes.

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

const BASE = -24; // the signature's baseline on the page
const XH = 28; // its x-height

/** The signature's pen strokes, in the order they were written. */
function signatureStrokes() {
  const P = (x, y) => ({ x, y });
  // First stroke: a tall capital that opens with a curl, swells down to the
  // line, loops at its foot and runs on into a long underline beneath the
  // whole name.
  const capital = [
    P(-196, 30), P(-204, 52), P(-220, 64), P(-236, 60), P(-238, 46), P(-226, 36),
    P(-216, 20), P(-222, -4), P(-238, -28), P(-258, -40), P(-272, -32), P(-266, -18),
    P(-246, -18), P(-218, -38), P(-176, -62), P(-124, -80), P(-60, -86), P(10, -80),
    P(66, -66), P(98, -52),
  ];
  // Second stroke: the small letters, joined, loops like e and l and arches
  // like n, and an exit hairline rising into the nib.
  const pts = [P(-214, BASE + 4), P(-206, BASE + 2)];
  let x = -204;
  const loop = (h, w = 26, r = 9) => {
    for (let k = 1; k <= 12; k++) {
      const t = (k / 12) * Math.PI * 2;
      pts.push(P(x + (w * t) / (2 * Math.PI) - r * Math.sin(t), BASE + (h / 2) * (1 - Math.cos(t))));
    }
    x += w;
  };
  const arch = (h, w = 20) => {
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      pts.push(P(x + w * t, BASE + h * Math.sin(Math.PI * Math.pow(t, 0.75))));
    }
    x += w;
  };
  loop(XH);
  loop(84, 28, 10);
  arch(XH);
  arch(XH);
  loop(XH);
  loop(78, 28, 10);
  loop(XH);
  pts.push(P(x + 8, BASE + 6), P(x + 20, BASE + 16), P(0, 0));
  return [catmull(capital, 7), catmull(pts, 5)];
}

/** Width of the pen line at each point: thick going down, thin going up. */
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

/** A variable-width line as a filled outline, in page coordinates. */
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

function signaturePaths() {
  const pieces = [];
  const gloss = [];
  const thick = [];
  for (const stroke of signatureStrokes()) {
    const widths = smoothWidths(penWidths(stroke));
    // Draw the ribbon in short overlapping pieces: one long self-crossing
    // outline would leave holes where the loops cross.
    const step = 6;
    for (let i = 0; i < stroke.length - 1; i += step) {
      const j = Math.min(stroke.length - 1, i + step + 1);
      pieces.push(planePoly(ribbon(stroke.slice(i, j + 1), widths.slice(i, j + 1)), 0.5));
    }
    // Runs along the thick strokes: a wet gloss, and where the distant
    // lights land on the ink.
    let g = [];
    let t = [];
    for (let i = 0; i <= stroke.length; i++) {
      const w = i < stroke.length ? widths[i] : 0;
      if (w > 5.5) g.push({ x: stroke[i].x - 0.9, y: stroke[i].y + 1 });
      else if (g.length) {
        if (g.length > 3) gloss.push(planeLine(g, 0.6));
        g = [];
      }
      if (w > 6.5) t.push(stroke[i]);
      else if (t.length) {
        if (t.length > 4) thick.push(t);
        t = [];
      }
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
    <linearGradient id="${id}-paper" x1="0" y1="0" x2="512" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#b9b1a0"/>
      <stop offset="0.45" stop-color="#e6dfcf"/>
      <stop offset="1" stop-color="#f3eee2"/>
    </linearGradient>
    <linearGradient id="${id}-flapfill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7f2e7"/>
      <stop offset="1" stop-color="#cfc6b3"/>
    </linearGradient>
    <linearGradient id="${id}-panelgrad" x1="${f(SCENE.page.gradFrom.x)}" y1="${f(SCENE.page.gradFrom.y)}" x2="${f(SCENE.page.gradTo.x)}" y2="${f(SCENE.page.gradTo.y)}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1b1b1b" stop-opacity="0.75"/>
      <stop offset="1" stop-color="#1b1b1b" stop-opacity="0"/>
    </linearGradient>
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
    <clipPath id="${id}-sig"><path d="${SCENE.sig.body}"/></clipPath>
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
      <circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r * 2.6)}" fill="${l.color}" opacity="0.12" filter="url(#${id}-blur8)"/>
      <circle cx="${f(p.x)}" cy="${f(p.y)}" r="${r}" fill="url(#${id}-bokeh${i})"/>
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
      <path d="${p.dots}" fill="#16171a" opacity="0.85"/>
      <path d="${p.speed}" fill="none" stroke="#16171a" stroke-width="0.8" stroke-linecap="round" opacity="0.8"/>
      <path d="${p.grad}" fill="url(#${id}-panelgrad)"/>
      <path d="${p.frames}" fill="none" stroke="#0f1012" stroke-width="2" stroke-linejoin="miter"/>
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
    const seg = run.slice(k, Math.min(run.length, k + 4)).map((q) => ({ x: q.x + 1.2, y: q.y - 0.4 }));
    if (seg.length < 2) return '';
    return `<g class="pp-l${i}" opacity="${lightOpacity(i)}">
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="${l.color}" stroke-width="3" stroke-linecap="round" opacity="0.55" filter="url(#${id}-soft)"/>
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="${l.color}" stroke-width="1.1" stroke-linecap="round"/>
    </g>`;
  }).join('');
  const inkLayer = `<path d="${sig.body}" fill="#0b0d10"/>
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

  return `${bg}${lights}${page}${inkLayer}${nibLayer}`;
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
