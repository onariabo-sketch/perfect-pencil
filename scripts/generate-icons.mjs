// Generates the Perfect Pencil app icon, after Omar's hand sketch of
// 18-12-2026: a rounded square with a double gold border, framing a white
// drawing block on a desk, seen from the author's side on a diagonal. A whole
// G-pen holder comes in from the top right corner, jade lacquer with
// PERFECT PENCIL in gold and a ridged chrome ferrule, and its nib rests on the
// page. In the near margin, sharp, the signature: an urban, manga-style tag
// built from a heartbeat, in black with a jade drop shadow, ending at the nib;
// below it a FIN caption box, and a pulse line that rises into an arrow.
// Behind, the finished last page of an invented manga (an eye, two faces
// about to touch, the two of them under the moon) goes softer and softer
// with distance, as through a macro lens. The desk ends in a level horizon
// against a big window, out of focus: sky and roofs by day, towers with lit
// windows and the moon by night, with the light or the dark of the room
// over it. On the desk, by the window, a glass inkwell with a gold neck
// stands up over the horizon. Points of prism light drift over the
// drawings, cross and fade.
//
// The scene is modelled in 3D (the block, the page plane, the pen holder and
// a curled metal sheet for the nib) and projected with a pinhole camera, so the perspective
// is real: the page recedes and the nib grows as it nears the viewer.
//
// Outputs (in public/), each in a Day and a Night version (`-night`):
//   icon.svg, favicon.svg       static icon (rounded square, gold border)
//   icon-animated.svg           same art with the points of light drifting,
//                               the reflections shimmering and a sweep on the
//                               nib, in CSS (stops with reduced motion)
//   icon-maskable.svg           full-bleed square without the border
//                               (maskable; Day only, like the PNGs: an
//                               installed app's icon can't follow the theme)
//   PNGs for the PWA manifest   only if `@resvg/resvg-js` can be imported
// With `--gif`, it also writes docs/identidad-visual/icono-animado.gif and
// icono-animado-noche.gif, which need `@resvg/resvg-js` and ImageMagick's
// `convert`. Neither is a project dependency: without them the script says
// how to get the files.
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

// Day and Night: the same shot in daylight, fading into a bright, blown-out
// background, and at night under a desk lamp, fading into the dark.
const MODES = {
  day: {
    far: '#fffdf8', // what the background fades into
    deskNear: '#cfc2ad',
    deskMid: '#efe7d8',
    paper: ['#ffffff', '#fbfaf6', '#efede7'],
    white: '#fbfaf7',
    front: '#efede7',
    side: '#d9d6ce',
    leaves: '#b8b3a8',
    edge: '#ffffff',
    cast: 0.28, // shadows on the desk and the page
    vignette: ['#3a3125', 0.2],
    glow: 0.07, // the points of light as a glow on the paper
    holo: 0.4, // ... and on the drawings
    bokeh: 0.4,
    nibTint: 0,
    tag: '#1f9a78', // the signature's drop shadow
    wall: '#ded5c5',
    sill: ['#ffffff', '#b3a690'], // top and front of the window sill
    sky: ['#a9cbea', '#dcebf7', '#f7fbff'], // top, middle, at the sill
    roofs: '#b9c8d4',
    trees: '#9fb4a8',
    lit: null, // no lit windows by day
    underSill: '#8c7f6a', // the wall in the sill's shadow
    seam: '#3a3128', // where the desk meets the wall
    post: '#75695a',
    moon: null,
    ink: ['#0a1714', '#1f9a78'], // the inkwell's ink and its glint
  },
  night: {
    far: '#07090c',
    deskNear: '#2b2620',
    deskMid: '#232838',
    paper: ['#fdf6e6', '#f1e7d1', '#c9bea6'],
    white: '#f7efdc',
    front: '#d8cfbd',
    side: '#a9a08e',
    leaves: '#8d8473',
    edge: '#fff4dc',
    cast: 0.45,
    vignette: ['#000000', 0.55],
    glow: 0.12,
    holo: 0.55,
    bokeh: 0.85,
    nibTint: 0.38,
    tag: '#1f9a78',
    wall: '#0d0f13',
    sill: ['#4b5268', '#08090b'],
    sky: ['#070d1c', '#13223f', '#2a3c5e'],
    roofs: '#05070c',
    trees: '#030409',
    lit: '#ffc46b',
    underSill: '#050608',
    seam: '#000000',
    post: '#030405',
    moon: '#f6eed6',
    ink: ['#06100d', '#3ad6a6'],
  },
};

const LOOP_SECONDS = 4; // one animation cycle
const INK = '#121316';
// The hologram's colours, saturated so the ink stays readable on paper.
const HOLO = ['#e0457b', '#e3a22b', '#1fb57f', '#2f8fe0', '#7d5be0'];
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
// World: the drawing block lies on the desk with its top sheet in the plane
// z = 0 (x to the right, y away from the author, z up). The nib tip touches
// the page at the origin, and the pen holder rises from it toward the top
// right corner of the frame.

// Camera set-up, as in Omar's sketch of 18-12-2026: the block is seen from
// the author's side, raised and turned, so the page runs across the frame on
// a diagonal and its far side ends in the room behind it.
const CAM_YAW = -35 * (Math.PI / 180);
const CAM_PITCH = 35 * (Math.PI / 180);
const CAM_DIST = 520;
const FOCAL = 760;
const CAM_ROLL = 0;
const LOOK = v3(0, 0, 0);
const CAM = add(
  LOOK,
  v3(
    CAM_DIST * Math.cos(CAM_PITCH) * Math.sin(CAM_YAW),
    -CAM_DIST * Math.cos(CAM_PITCH) * Math.cos(CAM_YAW),
    CAM_DIST * Math.sin(CAM_PITCH),
  ),
);
const FWD = norm(sub(LOOK, CAM));
const [RIGHT, UP] = (() => {
  const r = norm(cross(FWD, v3(0, 0, 1)));
  const u = cross(r, FWD);
  const c = Math.cos(CAM_ROLL);
  const s = Math.sin(CAM_ROLL);
  return [add(mul(r, c), mul(u, s)), add(mul(u, c), mul(r, -s))];
})();
const CENTER = { x: 215, y: 362 };
const PAGE_TOP = 460;

// The room: the desk ends at a wall square to the camera's view, so the
// desk's back edge, the horizon of the picture, runs level across the frame,
// with a window above it (Omar, 18-12-2026). WALL_D is the wall's distance
// from the nib tip, along the desk.
const FH = norm(v3(FWD.x, FWD.y, 0));
const ACROSS = v3(FH.y, -FH.x, 0);
const WALL_D = 620;
const onWall = (s, z) => add(add(mul(FH, WALL_D), mul(ACROSS, s)), v3(0, 0, z));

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

// The hologram's glow, caught as coloured streaks on the chrome of the nib
// and on the wet ink. `p` is the direction each glow comes from; `amp` and
// `speed` drive a gentle shimmer (speed is cycles per loop, so the GIF loops
// without a seam).
const LIGHTS = [
  { color: '#ff8fab', p: v3(-0.7, 1, 0.3), amp: 0.5, speed: 1, phase: 0.1 },
  { color: '#ffcf7a', p: v3(-0.3, 1, 0.45), amp: 0.25, speed: 1, phase: 0.55 },
  { color: '#7cc8ff', p: v3(0.1, 1, 0.3), amp: 0.55, speed: 2, phase: 0.3 },
  { color: '#9cf2c6', p: v3(-0.5, 1, 0.6), amp: 0.45, speed: 1, phase: 0.8 },
  { color: '#b79bff', p: v3(0.3, 1, 0.5), amp: 0.55, speed: 2, phase: 0.05 },
];

// Key light: daylight from a window, beyond the block and to the left.
const KEY = norm(v3(-0.45, 0.55, 0.7));

// ---------------------------------------------------------------- the nib

// Half-width of the nib along its axis (u = distance from the tip): the
// G-pen's long point, the shoulder notches, then the body that leaves the
// frame. Units match the world.
const NIB_LEN = 520;
const NIB_SCALE = 0.6; // the nib's size next to the page and the holder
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
// the convex back. The pen is held as the author would hold it: leaning to
// the right, up from the page and a little toward the author, with its
// engraved back turned toward the viewer and then rolled a little.
const AXIS = norm(v3(0.76, 0.07, 0.64));
const ROLL = 0.3; // radians around the axis
const SIDE = (() => {
  const toCam = norm(sub(CAM, v3(0, 0, 0)));
  const s0 = norm(cross(AXIS, toCam));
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
// +y runs away from the author toward the window.
function environment(r) {
  // Below: the white page and the pale desk in daylight. At the horizon, a
  // dark band (the far side of the room), which gives the chrome its
  // contrast. Above: the room, lighter toward the window.
  let lum = r.z < 0 ? mix(0.74, 0.6, clamp(-r.z)) : mix(0.42, 0.5, clamp(r.z));
  lum -= 0.42 * Math.exp(-Math.pow((r.z - 0.06) / 0.1, 2));
  lum += 0.55 * Math.pow(clamp(dot(r, KEY)), 6);
  return clamp(lum);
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
  // A faint cool tint from the window daylight.
  return rgb([c[0] * 0.97, c[1] * 0.99, c[2] * 1.02]);
}

const NU = 40;
const NV = 20;
// The nib goes into the holder's ferrule here; the rest of it is hidden.
const FERRULE_U = 172 * NIB_SCALE;
const UMAX = FERRULE_U + 1;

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

/** Along the nib, the line where the curl reflects the window. */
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
 * A coloured point of light reflected in the chrome: a thin coloured line running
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

/** The nib's shadow on the page, from the window light. */
function nibShadow() {
  const d = mul(KEY, -1); // the way the window light travels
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

// ---------------------------------------------------------------- the holder
//
// The whole pen, as in Omar's sketch: the nib sits in a chrome ferrule with
// grip rings, and the holder's lacquered jade barrel runs out of the frame at
// the top right corner, with PERFECT PENCIL in gold along it.

const FERRULE_LEN = 64;
/** The holder's shadow on the page, from the window light. */
function holderShadow() {
  const d = mul(KEY, -1);
  const onPage = (p) => project(add(p, mul(d, -p.z / d.z)));
  const left = [];
  const right = [];
  for (let u = FERRULE_U; u <= FERRULE_U + 420; u += 8) {
    const side = norm(cross(AXIS, d));
    left.push(onPage(add(holderCentre(u), mul(side, holderRadius(u)))));
    right.push(onPage(add(holderCentre(u), mul(side, -holderRadius(u)))));
  }
  return poly(clipBox([...left, ...right.reverse()]));
}
const BARREL_R = CURL * 0.72;
/** The holder's centre line: the axis of the nib's curl. */
const holderCentre = (u) => add(mul(AXIS, u), add(mul(TOP, -CURL), v3(0, 0, NIB_LIFT)));
/** Radius of the holder at `u`: a rounded lip, grip rings, then the barrel. */
function holderRadius(u) {
  const t = u - FERRULE_U;
  const ferrule = CURL + 1.8;
  if (t < 0) return ferrule - 1.5;
  if (t < 5) return ferrule - 1.5 + 1.5 * Math.sin((t / 5) * (Math.PI / 2));
  if (t < FERRULE_LEN - 6) {
    const k = (t - 5) / (FERRULE_LEN - 11);
    // Four grip rings in the middle of the ferrule.
    const ring = k > 0.2 && k < 0.8 ? 1.3 * Math.pow(Math.abs(Math.sin(((k - 0.2) / 0.6) * Math.PI * 4)), 0.6) : 0;
    return ferrule + ring;
  }
  if (t < FERRULE_LEN) return mix(ferrule, BARREL_R, (t - FERRULE_LEN + 6) / 6);
  return BARREL_R + 0.012 * (t - FERRULE_LEN);
}
const isFerrule = (u) => u - FERRULE_U < FERRULE_LEN - 3;
/** A frame around the holder's axis, for points on its surface. */
const H_SIDE = norm(cross(AXIS, TOP));
const H_UP = norm(cross(H_SIDE, AXIS));
function holderPoint(u, th, r = holderRadius(u)) {
  return add(holderCentre(u), add(mul(H_SIDE, r * Math.cos(th)), mul(H_UP, r * Math.sin(th))));
}
const holderNormal = (th) => norm(add(mul(H_SIDE, Math.cos(th)), mul(H_UP, Math.sin(th))));
// Far enough to leave the frame at the top right, but never past the camera.
const HOLDER_END = (() => {
  let u = FERRULE_U;
  while (u < 900) {
    const c = project(holderCentre(u));
    if (depthOf(holderCentre(u)) < 160 || c.x > 600 || c.y < -90) break;
    u += 4;
  }
  return u;
})();
/** The angle around the holder that faces the camera at `u`. */
function facingAngle(u) {
  const v = sub(CAM, holderCentre(u));
  return Math.atan2(dot(v, H_UP), dot(v, H_SIDE));
}

const LACQUER = hex(C.jadeDeep);
const LACQUER_LIGHT = hex(C.jade);
function shadeLacquer(p, n) {
  const view = norm(sub(CAM, p));
  const r = sub(mul(n, 2 * dot(n, view)), view);
  const diffuse = 0.35 + 0.65 * clamp(dot(n, KEY));
  const env = environment(r);
  const spec = 0.6 * Math.pow(env, 4) + 0.9 * Math.pow(clamp(dot(r, KEY)), 50);
  const base = LACQUER.map((c, i) => mix(c, LACQUER_LIGHT[i], diffuse) * (0.55 + 0.45 * diffuse));
  return rgb(base.map((c) => mix(c, 245, clamp(spec))));
}

function holderGeometry() {
  const us = [];
  for (let u = FERRULE_U; u < FERRULE_U + FERRULE_LEN; u += 1.2) us.push(u);
  for (let u = FERRULE_U + FERRULE_LEN; u <= HOLDER_END; u += 6) us.push(u);
  const NT = 36;
  const faces = [];
  for (let i = 0; i < us.length - 1; i++) {
    const u0 = us[i];
    const u1 = us[i + 1];
    const um = (u0 + u1) / 2;
    for (let j = 0; j < NT; j++) {
      const a = (j / NT) * 2 * Math.PI;
      const b = ((j + 1) / NT) * 2 * Math.PI;
      const m = (a + b) / 2;
      const c = holderPoint(um, m);
      const n = holderNormal(m);
      if (dot(n, norm(sub(CAM, c))) < -0.02) continue;
      const quad = [holderPoint(u0, a), holderPoint(u1, a), holderPoint(u1, b), holderPoint(u0, b)];
      faces.push({ quad, depth: depthOf(c), color: isFerrule(um) ? shadeMetal(c, n) : shadeLacquer(c, n) });
    }
  }
  faces.sort((x, y) => y.depth - x.depth);
  // The ferrule's open end, where the nib goes in.
  // (Seen only when the open end turns toward the camera.)
  const mouth = [];
  const open = dot(mul(AXIS, -1), norm(sub(CAM, holderCentre(FERRULE_U)))) > 0;
  if (open) for (let k = 0; k < 40; k++) mouth.push(project(holderPoint(FERRULE_U, (k / 40) * 2 * Math.PI)));
  // The outline: the two silhouette lines and the open end.
  const left = [];
  const right = [];
  for (const u of us) {
    const th = facingAngle(u);
    left.push(project(holderPoint(u, th + Math.PI / 2)));
    right.push(project(holderPoint(u, th - Math.PI / 2)));
  }
  // Where the ferrule meets the lacquer.
  const seam = [];
  const uSeam = FERRULE_U + FERRULE_LEN - 3;
  const th0 = facingAngle(uSeam);
  for (let k = 0; k <= 24; k++) seam.push(project(holderPoint(uSeam, th0 - Math.PI / 2 + (k / 24) * Math.PI)));
  return {
    faces,
    mouth: mouth.length ? poly(mouth) : '',
    outline: poly(clipBox([...left, ...right.reverse()])),
    seam: line(seam),
    text: holderLettering(),
  };
}

// Pen-stroke capitals, one unit tall, for the lettering on the barrel and
// the FIN on the page.
const LETTERS = {
  P: [[[0, 0], [0, 1], [0.42, 1], [0.56, 0.93], [0.6, 0.78], [0.56, 0.63], [0.42, 0.56], [0, 0.56]]],
  E: [[[0.56, 1], [0, 1], [0, 0], [0.56, 0]], [[0, 0.52], [0.46, 0.52]]],
  R: [[[0, 0], [0, 1], [0.42, 1], [0.56, 0.93], [0.6, 0.78], [0.56, 0.63], [0.42, 0.56], [0, 0.56]], [[0.3, 0.56], [0.62, 0]]],
  F: [[[0.56, 1], [0, 1], [0, 0]], [[0, 0.52], [0.46, 0.52]]],
  C: [Array.from({ length: 15 }, (_, i) => {
    const a = (40 + (280 * i) / 14) * (Math.PI / 180);
    return [0.34 + 0.34 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)];
  })],
  T: [[[0, 1], [0.62, 1]], [[0.31, 1], [0.31, 0]]],
  N: [[[0, 0], [0, 1], [0.58, 0], [0.58, 1]]],
  I: [[[0.08, 0], [0.08, 1]]],
  L: [[[0, 1], [0, 0], [0.52, 0]]],
  ' ': [],
};
const LETTER_W = { I: 0.18, ' ': 0.32 };
/** Strokes of `text` in a plane: x along the line, y up, one unit tall. */
function lettering(text, gap = 0.26) {
  const out = [];
  let x = 0;
  for (const ch of text) {
    for (const stroke of LETTERS[ch]) out.push(stroke.map(([a, b]) => [x + a, b]));
    x += (LETTER_W[ch] ?? 0.62) + gap;
  }
  return { strokes: out, width: x - gap };
}

/** PERFECT PENCIL, in gold along the barrel, facing the camera. */
function holderLettering() {
  const size = BARREL_R * 0.5; // letter height, in world units
  const start = FERRULE_U + FERRULE_LEN + 8;
  const { strokes } = lettering('PERFECT PENCIL', 0.3);
  // Which way round the barrel reads as "up" on the screen: toward the top left.
  const thc = facingAngle(start + 40);
  const probe = (dth) => project(holderPoint(start + 40, thc + dth));
  const up = probe(0.3).y - probe(-0.3).y < 0 ? 1 : -1;
  const out = [];
  for (const stroke of strokes) {
    const pts = [];
    for (let i = 0; i < stroke.length - 1; i++) {
      const [x0, y0] = stroke[i];
      const [x1, y1] = stroke[i + 1];
      for (let k = 0; k < 4; k++) {
        const t = k / 4;
        const gx = mix(x0, x1, t);
        const gy = mix(y0, y1, t);
        const u = start + gx * size;
        if (u > HOLDER_END) break;
        const th = facingAngle(u) + up * ((gy - 0.5) * size) / BARREL_R;
        pts.push(project(holderPoint(u, th, BARREL_R + 0.3)));
      }
    }
    const [xl, yl] = stroke[stroke.length - 1];
    const ul = start + xl * size;
    if (ul <= HOLDER_END) pts.push(project(holderPoint(ul, facingAngle(ul) + up * ((yl - 0.5) * size) / BARREL_R, BARREL_R + 0.3)));
    if (pts.length > 1) out.push(line(pts));
  }
  return out.join(' ');
}

// ---------------------------------------------------------------- the page
//
// The last page of a manga, finished and inked, on the top sheet of a white
// drawing block that lies on the author's desk. Seen low and close, at a
// steep angle, the block's near edges show the stack of sheets and the jade
// backing board. Page
// coordinates are the plane's (x, y): the sheet runs from PAGE.left to
// PAGE.right and from PAGE.bottom to PAGE.top, and the signature sits in the
// bottom margin, the part nearest the viewer.

const W = (x, y, z = 0) => project(v3(x, y, z));
const PAGE = { left: -175, right: 330, bottom: -140, top: PAGE_TOP };
// The block's side that faces the camera.
const SIDE_X = CAM.x < PAGE.left ? PAGE.left : PAGE.right;
// The wall of the room, behind the desk, with its window.
const STACK = 22; // thickness of the block's sheets
const BOARD = 4; // the backing board under them
const DESK = -STACK - BOARD; // height of the desk's surface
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

// Panels of the page, in page coordinates, in three rows: a close-up of an
// eye at the top, then a burst of focus lines beside two faces about to
// touch, then the closing panel (the two of them under the moon) beside one
// more burst, nearest the viewer. They are few and bold, so they still read
// out of focus. `s` scales a panel's drawing to the page, and `ox` moves the
// drawing right inside its panel, in page units. Each panel's drawing is
// written in its own (u, v) units: u to the right, v down from the panel's
// top left.
const PANELS = {
  eye: { x0: -165, x1: 320, y0: 318, y1: 440, s: 0.8, ox: 129 },
  spark: { x0: -165, x1: -12, y0: 214, y1: 306, s: 0.75, seed: 23 },
  faces: { x0: 0, x1: 320, y0: 214, y1: 306, s: 0.7 },
  last: { x0: -165, x1: 190, y0: 88, y1: 203, s: 0.5, ox: 10 },
  burst: { x0: 202, x1: 320, y0: 88, y1: 203, s: 0.75, seed: 41 },
};

/** A panel's size in its drawing's own units. */
const artSize = (p) => [(p.x1 - p.x0 - (p.ox ?? 0)) / (p.s ?? 1), (p.y1 - p.y0) / (p.s ?? 1)];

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

/** Signed area of a polygon (any orientation convention). */
const area = (pts) => pts.reduce((a, p, i) => {
  const q = pts[(i + 1) % pts.length];
  return a + p.x * q.y - q.x * p.y;
}, 0) / 2;
/** Every filled shape wound the same way, so overlapping shapes add up. */
const wound = (pts) => (area(pts) < 0 ? [...pts].reverse() : pts);

/** A pen line that swells in the middle and thins to a point at both ends. */
function inkLine(d, w, a = 0.3, b = 0.35) {
  const out = [];
  for (const s of flatten(d)) {
    // Even out the points so the width changes smoothly.
    const pts = [s.pts[0]];
    for (const p of s.pts.slice(1)) {
      const q = pts[pts.length - 1];
      const n = Math.max(1, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / 3));
      for (let k = 1; k <= n; k++) pts.push({ x: q.x + ((p.x - q.x) * k) / n, y: q.y + ((p.y - q.y) * k) / n });
    }
    const n = pts.length - 1;
    const widths = pts.map((_, i) => {
      const t = i / n;
      return w * Math.pow(clamp(Math.min(1, t / a, (1 - t) / b)), 0.7) + 0.15;
    });
    out.push(ribbon(pts, widths));
  }
  return out;
}

/**
 * A panel's drawing, projected: `fills` (black), `whites` (paper-white fills
 * drawn over the black, outlined), `over` (black fills drawn over the white
 * ones), `inks`, `whiteInks` and `overInks` (tapered pen lines, `w` page
 * units at their widest) and `strokes` (even pen lines; `back` ones go under
 * the white shapes).
 */
function panelArt(panel, { fills = [], whites = [], over = [], overInks = [], inks = [], whiteInks = [], strokes = [] }) {
  const k = panel.s ?? 1;
  const x0 = panel.x0 + (panel.ox ?? 0);
  const map = (p) => W(x0 + p.x * k, panel.y1 - p.y * k, 0.4);
  const out = { fill: [], white: [], over: [], strokes: [], back: [] };
  const shapes = (list) => list.flatMap((d) => flatten(d).map((s) => s.pts));
  for (const pts of [...shapes(fills), ...inks.flatMap(({ d, w, a, b }) => inkLine(d, w, a, b))]) {
    out.fill.push(poly(wound(pts).map(map)));
  }
  for (const pts of [...shapes(whites), ...whiteInks.flatMap(({ d, w, a, b }) => inkLine(d, w, a, b))]) {
    out.white.push(poly(wound(pts).map(map)));
  }
  for (const pts of [...shapes(over), ...overInks.flatMap(({ d, w, a, b }) => inkLine(d, w, a, b))]) {
    out.over.push(poly(wound(pts).map(map)));
  }
  for (const { d, w, back = false } of strokes) {
    for (const s of flatten(d)) {
      const p0 = s.pts[0];
      const sw = Math.round(w * k * scaleAt(x0 + p0.x * k, panel.y1 - p0.y * k) * 4) / 4;
      const pts = s.closed ? [...s.pts, s.pts[0]] : s.pts;
      (back ? out.back : out.strokes).push({ d: line(pts.map(map)), w: Math.max(0.25, sw) });
    }
  }
  return out;
}

/** Close-up of her eye: a winged lid, a dark iris with highlights, a tear. */
function eyeArt() {
  const fills = [
    ellipse(232, 80, 33, 37),
    // The upper lid, a thick band of lashes.
    'M128 76 C168 34 262 24 334 50 L338 60 C266 38 178 46 138 82 Z',
  ];
  const inks = [
    { d: 'M322 50 Q340 40 354 26', w: 4.5, a: 0.1, b: 0.8 },
    { d: 'M330 58 Q348 54 362 44', w: 3.5, a: 0.1, b: 0.8 },
    { d: 'M142 74 Q128 70 116 74', w: 3, a: 0.1, b: 0.8 },
    { d: 'M150 104 Q222 128 304 98', w: 2.6 },
    { d: 'M176 112 L170 120 M206 118 L202 127 M268 112 L272 121', w: 1.4, a: 0.1, b: 0.7 },
    { d: 'M150 20 Q232 0 316 18', w: 5.5 },
    { d: 'M0 14 C60 40 110 -2 172 34', w: 4.2 },
    { d: 'M0 40 C50 66 96 22 140 58', w: 3.6 },
    { d: 'M24 0 C70 26 140 -8 204 12', w: 3 },
    { d: 'M0 70 C40 92 72 60 106 88', w: 3.2 },
    { d: 'M372 0 C362 40 384 80 370 135', w: 3 },
    { d: 'M392 0 C384 50 400 90 392 135', w: 2.6 },
  ];
  const whites = [
    ellipse(246, 62, 13, 10, -0.4),
    ellipse(216, 96, 6, 4.5),
    'M168 116 Q158 134 168 146 Q178 134 168 116 Z',
  ];
  const whiteInks = [{ d: 'M208 98 Q232 112 256 96', w: 3.2 }];
  const strokes = [{ d: circle(232, 80, 17, 24), w: 0.9, back: true }];
  return panelArt(PANELS.eye, { fills, whites, inks, whiteInks, strokes });
}

/** A beat of emotion: focus lines toward a four-point sparkle. */
function sparkArt(panel) {
  const fills = [];
  const rand = rng(panel.seed);
  const [pw, ph] = artSize(panel);
  const cx = pw / 2;
  const cy = ph / 2;
  // Distance from the centre to the panel's edge along angle t.
  const reach = (t) => Math.min(Math.abs(cx / (Math.cos(t) || 1e-9)), Math.abs(cy / (Math.sin(t) || 1e-9)));
  const wedges = [];
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * 2 * Math.PI + rand() * 0.05;
    const r0 = 38 + rand() * 22;
    const w = 0.01 + rand() * 0.018;
    const p = (r, t) => `${f(cx + r * Math.cos(t))} ${f(cy + r * Math.sin(t))}`;
    wedges.push(`M${p(r0, a)} L${p(reach(a - w), a - w)} L${p(reach(a + w), a + w)} Z`);
  }
  fills.push(wedges.join(' '));
  const star = (x, y, r) =>
    `M${x} ${y - r} Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y} Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r} Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y} Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r} Z`;
  const whites = [star(cx, cy, 28), star(cx + 32, cy - 24, 9), star(cx - 28, cy + 28, 6)];
  return panelArt(panel, { fills, whites });
}

/** Mirrors an absolute path left to right around u = `axis`. */
function mirror(d, axis) {
  let k = 0;
  return d.replace(/-?\d*\.?\d+(?:e-?\d+)?/g, (n) => String(f2(k++ % 2 ? Number(n) : 2 * axis - Number(n))));
}

/**
 * Sound effect lettering: each stroke drawn as a fat black line with a white
 * one inside it, as manga letters "ドキッ" (doki, the sound of a heartbeat)
 * are drawn. `glyphs` are pen paths in the panel's units.
 */
function sfx(glyphs, w) {
  return {
    inks: glyphs.map((d) => ({ d, w: w * 1.9, a: 0.06, b: 0.06 })),
    whiteInks: glyphs.map((d) => ({ d, w, a: 0.12, b: 0.12 })),
  };
}
/** ドキッ at (x, y), `h` units tall, as pen paths. */
function doki(x, y, h) {
  const k = h / 40;
  const P = (d) => shift(d.replace(/-?\d*\.?\d+/g, (n) => String(f2(Number(n) * k))), x, y);
  return [
    // ド: the stem, its short stroke and the two dakuten ticks.
    P('M0 0 L1 40'), P('M3 15 L17 24'), P('M13 -3 L16 6'), P('M19 -5 L22 4'),
    // キ: two crossbars rising to the right, and the slanted stem.
    P('M30 12 L58 7'), P('M28 25 L61 19'), P('M40 -2 L48 41'),
    // ッ: two small ticks and the sweep.
    P('M68 18 L71 25'), P('M75 15 L78 22'), P('M86 14 Q88 32 70 40'),
  ];
}

/**
 * Two faces in profile, close enough to touch, against a screentone that
 * glows behind them, with soft bubbles (as shoujo manga draws a heartbeat)
 * and the sound of it, ドキッ, in the corner.
 */
function facesArt() {
  const [pw, ph] = artSize(PANELS.faces);
  const fills = [];
  const whites = [];
  const strokes = [];
  // Screentone: dots that grow away from the glow between the two faces.
  const dots = [];
  const cx = 226;
  const cy = 58;
  for (let v = 3; v < ph; v += 7) {
    for (let u = 3 + ((v / 7) % 2) * 3.5; u < pw - 2; u += 7) {
      const dist = Math.hypot((u - cx) / 1.6, v - cy);
      const r = 0.3 + 2.6 * clamp((dist - 30) / 130);
      if (r > 0.6) dots.push(`M${f(u - r)} ${f(v)} L${f(u)} ${f(v - r)} L${f(u + r)} ${f(v)} L${f(u)} ${f(v + r)} Z`);
    }
  }
  fills.push(dots.join(' '));
  // Her, facing right: a bun at the back, a fringe, the nose, the lips, the
  // chin and the neck.
  const her =
    'M108 120 L118 92 C96 84 86 46 110 26 C122 8 160 0 182 18 C190 26 190 36 189 44 C190 50 193 54 195 58 L203 70 L196 73 C198 76 199 78 196 80 C199 83 198 86 194 88 C192 95 186 99 178 99 L171 104 L174 120 Z';
  const bun = circle(100, 30, 17, 18);
  // Him, facing left: short spiky hair.
  const him = mirror(
    'M106 120 L114 90 C96 82 92 46 112 26 L104 12 L124 18 L126 2 L142 14 L154 0 L160 14 L176 6 L176 20 C186 30 189 40 189 46 C190 51 193 55 194 59 L201 70 L195 73 C197 76 198 78 195 80 C198 83 197 86 194 88 C193 96 188 102 180 103 L172 106 L175 120 Z',
    226,
  );
  fills.push(her, bun, him);
  // Hair blown back from her, and a few strands of his.
  const inks = [
    { d: 'M96 40 C70 34 52 50 30 44', w: 3.4 },
    { d: 'M92 52 C66 54 48 70 22 64', w: 3 },
    { d: 'M96 64 C78 74 60 88 40 86', w: 2.6 },
    { d: 'M104 22 C86 12 70 18 52 10', w: 2.4 },
    { d: 'M348 30 C366 26 380 34 396 28', w: 2 },
  ];
  // Light along their profiles, a blush, and the gleam in each eye.
  const whiteInks = [
    { d: 'M183 22 C188 32 188 42 189 48 L196 60', w: 1.6 },
    { d: 'M269 22 C264 32 264 42 263 48 L256 60', w: 1.6 },
    { d: 'M176 66 L186 64 M172 70 L182 68', w: 1.2, a: 0.2, b: 0.2 },
    { d: 'M276 66 L266 64 M280 70 L270 68', w: 1.2, a: 0.2, b: 0.2 },
  ];
  whites.push(ellipse(181, 52, 3.4, 1.6, 0.2, 10), ellipse(271, 52, 3.4, 1.6, -0.2, 10));
  // A heart between them, as shoujo manga draws one.
  const heart = 'M226 44 C212 33 205 24 212 16 C218 10 225 13 226 19 C227 13 234 10 240 16 C247 24 240 33 226 44 Z';
  whites.push(heart);
  strokes.push({ d: heart, w: 1.6 });
  // Bubbles: rings of light drifting up between and around them.
  const rand = rng(31);
  const rings = [];
  for (let k = 0; k < 16; k++) {
    const u = 150 + rand() * 260;
    const v = 6 + rand() * 100;
    if (Math.abs(u - cx) < 40 && v > 30) continue;
    const r = 2 + rand() * 7;
    whites.push(circle(f(u), f(v), r, 14));
    rings.push(circle(f(u), f(v), r, 14));
  }
  strokes.push({ d: rings.join(' '), w: 0.5 });
  // The sound of the heartbeat.
  const s1 = sfx(doki(318, 14, 40), 4.2);
  const s2 = sfx(doki(18, 84, 22), 2.6);
  return panelArt(PANELS.faces, {
    fills,
    whites,
    inks: [...inks, ...s1.inks, ...s2.inks],
    whiteInks: [...whiteInks, ...s1.whiteInks, ...s2.whiteInks],
    strokes,
  });
}

/** Moves every point of an absolute path (pairs of numbers) by (dx, dy). */
function shift(d, dx, dy) {
  let k = 0;
  return d.replace(/-?\d*\.?\d+(?:e-?\d+)?/g, (n) => String(f2(Number(n) + (k++ % 2 ? dy : dx))));
}

/**
 * The closing panel: the two of them on a hill, holding hands in silhouette
 * against a rising moon, under the branch of a tree, with petals carried by
 * the wind. The sky is pen hatching that opens into a halo around the moon.
 */
function lastArt() {
  const [pw] = artSize(PANELS.last);
  const moon = { x: 430, y: 112, r: 96 };
  const strokes = [];
  // Hatched sky: heavier lines at the top, lighter toward the horizon, each
  // broken where it would cross the moon's halo.
  for (let v = 5; v < 196; v += 5.5) {
    const w = 0.35 + 1.7 * Math.pow(1 - v / 196, 1.5);
    const halo = moon.r + 16 + 10 * Math.sin(v * 0.7);
    const dy = v - moon.y;
    if (Math.abs(dy) < halo) {
      const dx = Math.sqrt(halo * halo - dy * dy);
      strokes.push({ d: `M0 ${f(v)} L${f(moon.x - dx)} ${f(v)} M${f(moon.x + dx)} ${f(v)} L${pw} ${f(v)}`, w, back: true });
    } else strokes.push({ d: `M0 ${f(v)} L${pw} ${f(v)}`, w, back: true });
  }
  // Her, then him, drawn with their feet at (0, 0).
  const her = [
    `${circle(0, -97, 9.5, 16)} M-5 -104 Q-14 -107 -26 -100 Q-42 -92 -60 -96 Q-46 -86 -32 -86 Q-44 -76 -58 -71 Q-36 -67 -16 -80 Q-9 -86 -7 -91 Z`,
    'M-2.6 -89 L2.6 -89 L2.6 -83 L-2.6 -83 Z',
    'M-7 -84 L7 -84 Q12 -70 9 -58 L21 -24 Q2 -19 -24 -25 L-15 -40 L-9 -58 Q-12 -70 -7 -84 Z',
    'M-7 -24 L-6.5 0 L-2.5 0 L-2.5 -24 Z M3 -24 L3 0 L7 0 L7 -24 Z',
  ];
  const him = [
    `${circle(0, -105, 10.5, 16)} M-10.5 -107 Q-10 -120 1 -119 Q13 -121 12 -105 Q7 -112 -1 -111 Q-6 -110 -10.5 -107 Z`,
    'M-3 -96 L3 -96 L3 -90 L-3 -90 Z',
    'M-11 -91 L11 -91 Q15 -70 13 -49 L-12 -49 Q-15 -70 -11 -91 Z',
    'M-11 -50 L-10.5 0 L-3 0 L-1 -38 L1 -38 L3 0 L10.5 0 L12 -50 Z',
  ];
  const fills = [
    // The tree at the left: trunk, a branch reaching over them, leafy clumps.
    'M86 212 C96 176 100 132 92 96 L106 92 C114 130 110 176 122 210 Z',
    [[80, 70, 30], [112, 48, 34], [150, 58, 30], [64, 96, 20], [130, 86, 24], [176, 40, 22], [212, 30, 18], [248, 26, 14], [96, 30, 22]]
      .map(([x, y, r]) => circle(x, y, r, 18)).join(' '),
  ];
  const over = [
    // The hill, rising to the crest where they stand, cutting the moon.
    `M0 214 Q140 204 260 198 Q360 190 428 184 Q500 180 ${pw} 196 L${pw} 230 L0 230 Z`,
    ...her.map((d) => shift(d, 406, 186)),
    ...him.map((d) => shift(d, 452, 184)),
  ];
  const inks = [
    { d: 'M104 110 Q78 96 60 96', w: 5, a: 0.2, b: 0.6 },
    { d: 'M110 62 Q190 30 290 22', w: 5.5, a: 0.1, b: 0.9 },
    // Two birds far off.
    { d: 'M286 66 Q293 59 300 66 Q307 59 314 66', w: 1.7, a: 0.2, b: 0.2 },
  ];
  const overInks = [
    // Their arms: the outer ones at their sides, the inner ones meeting.
    { d: 'M413 108 Q422 124 429 136', w: 4, a: 0.15, b: 0.3 },
    { d: 'M444 101 Q435 120 430 136', w: 4.4, a: 0.15, b: 0.3 },
    { d: 'M399 108 Q394 122 395 134', w: 3.6, a: 0.15, b: 0.3 },
    { d: 'M462 101 Q467 118 466 132', w: 4, a: 0.15, b: 0.3 },
    { d: 'M392 52 Q396 48 400 52 Q404 48 408 52', w: 1.3, a: 0.2, b: 0.2 },
  ];
  const rand = rng(5);
  const whites = [circle(moon.x, moon.y, moon.r, 44)];
  // Light through the leaves.
  const speck = [];
  for (let k = 0; k < 18; k++) speck.push(ellipse(60 + rand() * 150, 24 + rand() * 70, 2.4, 1.4, rand() * Math.PI, 8));
  whites.push(speck.join(' '));
  // Petals blown from the tree toward them: white over the dark sky, dark
  // over the moon.
  const petals = [];
  const dark = [];
  for (let k = 0; k < 24; k++) {
    const u = 170 + rand() * 410;
    const v = 20 + rand() * 150;
    const e = ellipse(u, v, 5, 2.4, rand() * Math.PI, 8);
    if (Math.hypot(u - moon.x, v - moon.y) < moon.r - 3) dark.push(e);
    else petals.push(e);
  }
  whites.push(petals.join(' '));
  over.push(dark.join(' '));
  // Stars over the hatching, away from the moon.
  const stars = [];
  for (let k = 0; k < 30; k++) {
    const u = 150 + rand() * 450;
    const v = 6 + rand() * 120;
    if (Math.hypot(u - moon.x, v - moon.y) < moon.r + 20) continue;
    stars.push(circle(f(u), f(v), 0.9 + rand() * 1.4, 8));
  }
  whites.push(stars.join(' '));
  // A speech balloon from her, with the lines of its words.
  const balloon = 'M222 26 C222 6 330 6 330 26 C330 46 300 52 286 52 L318 86 L270 52 C246 52 222 46 222 26 Z';
  whites.push(balloon);
  strokes.push({ d: balloon, w: 1.2 });
  overInks.push(
    { d: 'M240 20 L312 20', w: 2.2, a: 0.1, b: 0.1 },
    { d: 'M236 30 L306 30', w: 2.2, a: 0.1, b: 0.1 },
    { d: 'M246 40 L292 40', w: 2.2, a: 0.1, b: 0.1 },
  );
  // Grass along the crest, bent by the same wind as the petals.
  for (let u = 8; u < pw - 6; u += 9 + rand() * 8) {
    const base = u < 260 ? 214 - (u / 260) * 16 : u < 428 ? 198 - ((u - 260) / 168) * 14 : 184 + ((u - 428) / 172) * 12;
    const h = 6 + rand() * 9;
    overInks.push({ d: `M${f(u)} ${f(base + 2)} Q${f(u + 2)} ${f(base - h * 0.6)} ${f(u + 5)} ${f(base - h)}`, w: 1.6, a: 0.05, b: 0.9 });
  }
  // Moonlight along the crest of the hill.
  const whiteInks = [];
  strokes.push({ d: `${circle(376, 62, 10, 14)} ${circle(486, 70, 7, 12)} ${circle(500, 128, 5, 10)}`, w: 0.6 });
  return panelArt(PANELS.last, { fills, whites, over, overInks, inks, whiteInks, strokes });
}

function pagePaths() {
  const { left, right, bottom, top } = PAGE;
  const sheet = planePoly([P2(left, top), P2(right, top), P2(right, bottom), P2(left, bottom)], 0);
  // The stack of sheets: the faces seen along the near edges, with the lines
  // between the sheets.
  const front = poly(clipProject([P2(left, bottom, 0), P2(right, bottom, 0), P2(right, bottom, -STACK), P2(left, bottom, -STACK)]));
  const sx = SIDE_X;
  const side = poly(clipProject([P2(sx, bottom, 0), P2(sx, top, 0), P2(sx, top, -STACK), P2(sx, bottom, -STACK)]));
  const leaves = [];
  for (let k = 1; k < 9; k++) {
    const z = -(k / 9) * STACK + Math.sin(k * 2.3) * 0.3;
    const far = sx === left ? right : left;
    leaves.push(line([W(far, bottom, z), W(sx, bottom, z), W(sx, top, z)]));
  }
  // The backing board, a little larger than the sheets.
  const o = 3;
  const bl = left - o;
  const br = right + o;
  const bb = bottom - o;
  const bt = top + o;
  const boardTop = poly(clipProject([P2(bl, bt, -STACK), P2(br, bt, -STACK), P2(br, bb, -STACK), P2(bl, bb, -STACK)]));
  const boardFront = poly(clipProject([P2(bl, bb, -STACK), P2(br, bb, -STACK), P2(br, bb, DESK), P2(bl, bb, DESK)]));
  const bs = sx === left ? bl : br;
  const boardSide = poly(clipProject([P2(bs, bb, -STACK), P2(bs, bt, -STACK), P2(bs, bt, DESK), P2(bs, bb, DESK)]));
  // The desk, and the block's shadow on it, cast away from the window. The
  // desk runs back to the wall; its back edge is the horizon.
  const back = (q) => add(q, mul(FH, -6000));
  const desk = poly(clipProject([onWall(-6000, DESK), onWall(6000, DESK), back(onWall(6000, DESK)), back(onWall(-6000, DESK))]));
  // The wall is one big window: a low sill that juts out over the desk, the
  // glass, and the frame's posts and rail, all far out of focus.
  const SILL = DESK + 26;
  const LEDGE = 46;
  const out = (q, k) => add(q, mul(FH, -k));
  const wall = poly(clipProject([onWall(-6000, DESK), onWall(6000, DESK), onWall(6000, 4000), onWall(-6000, 4000)]));
  const sillTop = poly(clipProject([out(onWall(-6000, SILL), LEDGE), out(onWall(6000, SILL), LEDGE), onWall(6000, SILL), onWall(-6000, SILL)]));
  const sillFront = poly(clipProject([out(onWall(-6000, SILL), LEDGE), out(onWall(6000, SILL), LEDGE), out(onWall(6000, SILL - 9), LEDGE), out(onWall(-6000, SILL - 9), LEDGE)]));
  const GLASS0 = SILL + 16;
  const glass = poly(clipProject([onWall(-6000, GLASS0), onWall(6000, GLASS0), onWall(6000, 4000), onWall(-6000, 4000)]));
  const posts = [];
  for (const x of [-620, -330, -40, 250, 540]) {
    posts.push(poly(clipProject([onWall(x - 20, GLASS0), onWall(x + 20, GLASS0), onWall(x + 20, 4000), onWall(x - 20, 4000)])));
  }
  posts.push(poly(clipProject([onWall(-6000, SILL), onWall(6000, SILL), onWall(6000, GLASS0), onWall(-6000, GLASS0)])));
  posts.push(poly(clipProject([onWall(-6000, 300), onWall(6000, 300), onWall(6000, 326), onWall(-6000, 326)])));
  // The strip of wall under the sill, in the sill's shadow, and the dark
  // seam where the desk meets the wall: together they draw the horizon.
  const underSill = poly(clipProject([onWall(-6000, DESK), onWall(6000, DESK), onWall(6000, SILL - 9), onWall(-6000, SILL - 9)]));
  const seam = poly(clipProject([out(onWall(-6000, DESK), 10), out(onWall(6000, DESK), 10), onWall(6000, DESK + 4), onWall(-6000, DESK + 4)]));
  const horizon = project(onWall(0, DESK)).y;
  const glassBottom = project(onWall(0, GLASS0)).y;
  // What shows through the glass, drawn flat on the screen: far roofs and
  // trees by day, towers with lit windows and a moon by night.
  const rand = rng(57);
  const roofs = [];
  const lit = [];
  let u = -70;
  while (u < 590) {
    const w = 18 + rand() * 34;
    const h = 10 + rand() * 30;
    const y0 = glassBottom + 2;
    roofs.push(`M${f(u)} ${f(y0)} L${f(u)} ${f(y0 - h)} L${f(u + w)} ${f(y0 - h - (rand() < 0.4 ? 6 : 0))} L${f(u + w)} ${f(y0)} Z`);
    for (let wy = y0 - h + 4; wy < y0 - 3; wy += 6) {
      for (let wx = u + 3; wx < u + w - 3; wx += 6) if (rand() < 0.3) lit.push(`M${f(wx)} ${f(wy)} h2.6 v2.6 h-2.6 Z`);
    }
    u += w + 2 + rand() * 6;
  }
  const trees = [];
  for (let x = -40; x < 580; x += 26 + rand() * 30) {
    const r = 9 + rand() * 9;
    trees.push(circle(f(x), f(glassBottom - r * 0.6), r, 14));
  }
  const d = mul(KEY, -1);
  const onDesk = (p) => add(p, mul(d, (DESK - p.z) / d.z));
  const shadow = poly(clipProject([P2(bl, bt, 0), P2(br, bt, 0), P2(br, bb, 0), P2(bl, bb, 0)].map(onDesk)));
  const edges = line([W(sx === left ? right : left, bottom, 0.3), W(sx, bottom, 0.3), W(sx, top, 0.3)]);
  const frame = (p) => [
    { x: p.x0, y: p.y0 },
    { x: p.x1, y: p.y0 },
    { x: p.x1, y: p.y1 },
    { x: p.x0, y: p.y1 },
  ];
  const frames = Object.values(PANELS).map((p) => planePoly(frame(p))).join(' ');
  const arts = [eyeArt(), sparkArt(PANELS.spark), facesArt(), lastArt(), sparkArt(PANELS.burst)];
  const art = { fill: [], white: [], over: [], strokes: [], back: [] };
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
    front,
    side,
    leaves: leaves.join(' '),
    boardTop,
    boardFront,
    boardSide,
    desk,
    wall,
    sillTop,
    sillFront,
    glass,
    posts: posts.join(' '),
    roofs: roofs.join(' '),
    trees: trees.join(' '),
    underSill,
    seam,
    lit: lit.join(' '),
    horizon,
    glassBottom,
    shadow,
    edges,
    frames,
    frameWidth: f2(2.2 * scaleAt(80, 240)),
    fill: art.fill.filter(Boolean).join(' '),
    white: art.white.filter(Boolean).join(' '),
    over: art.over.filter(Boolean).join(' '),
    strokes: group(art.strokes),
    back: group(art.back),
  };
}

// ---------------------------------------------------------------- the signature
//
// An invented signature, as a mangaka signs the last page but in an urban,
// tagged hand, built from the pulse as in Omar's sketch: a sharp entry, then
// a cardiogram of three spikes that rise and plunge in hard zigzags, and the
// hairline into the nib, which is still on the page. Under it the page's
// FIN in a caption box, and from the box a pulse that ends in an arrow. A
// jade drop shadow lifts the tag off the paper, as on a wall. It spells no
// person's name. Drawn like a brush pen: heavy on downstrokes, hairline on
// upstrokes, slanted forward.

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
    return (1.2 + 7.5 * Math.pow(down, 1.25)) * clamp(taper, 0.15, 1);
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

/**
 * The signature's main stroke, in one go: the sharp entry, three heartbeats
 * of falling height, the T wave and the hairline into the nib.
 */
function signatureStroke() {
  const P = (x, y, c = false) => ({ x, y, c });
  const pts = [
    // The entry: a slash down to a sharp point, and back up to the line.
    P(-176, 30), P(-166, -40, true), P(-152, 0, true),
    // The flat line and the small P wave.
    P(-146, 0, true), P(-140, 9), P(-134, 0, true),
    // First beat: the dip, the tallest spike, the deepest plunge.
    P(-128, -10, true), P(-114, 82, true), P(-98, -48, true), P(-88, 0, true),
    P(-82, 0, true),
    // Second beat.
    P(-77, -8, true), P(-66, 60, true), P(-54, -36, true), P(-46, 0, true),
    // Third beat, the smallest.
    P(-41, -6, true), P(-33, 38, true), P(-25, -20, true), P(-19, 0, true),
    // The T wave.
    P(-17, 0, true), P(-14, 7), P(-10, 7), P(-7, 0, true),
    // The hairline into the nib.
    P(-3, 0), P(0, 0),
  ];
  // Slant it forward, as a fast hand does; the hairline ends at the nib's tip.
  const n = pts.length;
  return spline(pts.map((q, i) => (i < n - 2 ? { ...q, x: q.x + SLANT * q.y } : q)), 8);
}
const SLANT = 0.3;

/** A tapered stroke along `pts` (page units), `w` wide. */
function taperedStroke(pts, w, steps = 6) {
  const line = spline(pts, steps);
  const n = line.length - 1;
  return ribbon(line, line.map((_, i) => w * clamp(Math.min(i / n / 0.06, (n - i) / n / 0.04, 1), 0.25, 1)));
}

/**
 * The marks that go with the signature: the FIN caption box, its pulse that
 * ends in an arrow, and the spatter of a quick pen. Filled shapes and pen
 * lines, in page units.
 */
function signatureExtras() {
  const shapes = [];
  const lines = [];
  // FIN, in a caption box near the page's bottom edge.
  const box = { x0: -50, x1: 20, y0: -122, y1: -80 };
  lines.push({ pts: [{ x: box.x0, y: box.y0 }, { x: box.x1, y: box.y0 }, { x: box.x1, y: box.y1 }, { x: box.x0, y: box.y1 }, { x: box.x0, y: box.y0 }], w: 1.6 });
  const size = 25;
  const { strokes, width } = lettering('FIN', 0.34);
  const lx = (box.x0 + box.x1) / 2 - (width * size) / 2;
  const ly = (box.y0 + box.y1) / 2 - size / 2;
  for (const st of strokes) {
    lines.push({ pts: st.map(([gx, gy]) => ({ x: lx + gx * size, y: ly + gy * size })), w: 3.4 });
  }
  // From the box, the pulse goes on: a flat line, one beat, then a rise that
  // ends in an arrowhead.
  const P = (x, y, c = true) => ({ x, y, c });
  const arrow = [P(box.x1 + 2, -100), P(44, -100), P(50, -88), P(57, -116), P(63, -100), P(74, -100), P(168, -50)];
  shapes.push(taperedStroke(arrow, 3.6, 2));
  const tip = { x: 182, y: -42 };
  const back = norm(v3(168 - tip.x, -50 - tip.y, 0));
  const across = { x: -back.y, y: back.x };
  const base = { x: tip.x + back.x * 22, y: tip.y + back.y * 22 };
  shapes.push([tip, { x: base.x + across.x * 10, y: base.y + across.y * 10 }, { x: base.x + back.x * -5, y: base.y + back.y * -5 }, { x: base.x - across.x * 10, y: base.y - across.y * 10 }]);
  // Spatter from the fast plunges.
  const rand = rng(41);
  for (const [sx, sy, n] of [[-104, -58, 4], [-60, -46, 3]]) {
    for (let k = 0; k < n; k++) {
      const a = rand() * 2 * Math.PI;
      const d = 5 + rand() * 14;
      const r = 0.7 + rand() * 1.8;
      const pts = [];
      for (let j = 0; j < 10; j++) {
        const t = (j / 10) * 2 * Math.PI;
        pts.push({ x: sx + d * Math.cos(a) + r * Math.cos(t), y: sy + d * Math.sin(a) * 0.8 + r * Math.sin(t) });
      }
      shapes.push(pts);
    }
  }
  return { shapes, lines };
}

/** The drop shadow's offset on the page, toward the near right. */
const TAG_SHADOW = { x: 3.2, y: -4 };

function signaturePaths() {
  const stroke = signatureStroke();
  const widths = smoothWidths(penWidths(stroke), 4);
  const extras = signatureExtras();
  // Draw the ribbon in short overlapping pieces: one long self-crossing
  // outline would leave holes where the loops cross.
  const build = (dx, dy) => {
    const mv = (pts) => pts.map((q) => ({ x: q.x + dx, y: q.y + dy }));
    const pieces = [];
    const step = 5;
    for (let i = 0; i < stroke.length - 1; i += step) {
      const j = Math.min(stroke.length - 1, i + step + 1);
      pieces.push(planePoly(mv(ribbon(stroke.slice(i, j + 1), widths.slice(i, j + 1))), 0.5));
    }
    for (const pts of extras.shapes) pieces.push(planePoly(mv(pts), 0.5));
    return pieces.join(' ');
  };
  const pens = (dx, dy) =>
    extras.lines.map(({ pts, w }) => ({ d: planeLine(pts.map((q) => ({ x: q.x + dx, y: q.y + dy })), 0.6), w: f2(w * scaleAt(0, -100)) }));
  // Runs along the thick strokes: a wet gloss, and where the points of light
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
  return {
    body: build(0, 0),
    shadow: build(TAG_SHADOW.x, TAG_SHADOW.y),
    pens: pens(0, 0),
    shadowPens: pens(TAG_SHADOW.x, TAG_SHADOW.y),
    gloss: gloss.join(' '),
    thick,
    pool: W(0, 0, 0.5),
  };
}

// ---------------------------------------------------------------- the hologram
//
// Points of light that drift over the drawings: each is a soft disc of
// concentric prism colours, and where two meet their colours add up, cross
// and fade. Each one wanders on its own loop and brightens and dissolves at
// its own pace (whole cycles per loop, so the animation has no seam). They
// sit at page points and are drawn in screen space.
const FOCI = [
  { at: [120, 250], r: 110, ax: 50, ay: 30, sx: 1, sy: 1, so: 1, ph: 0.1 },
  { at: [250, 140], r: 80, ax: 40, ay: 24, sx: 1, sy: 2, so: 1, ph: 0.55 },
  { at: [40, 150], r: 100, ax: 50, ay: 30, sx: 1, sy: 1, so: 1, ph: 0.35 },
  { at: [150, 380], r: 140, ax: 70, ay: 30, sx: 1, sy: 1, so: 2, ph: 0.8 },
  { at: [260, 300], r: 110, ax: 50, ay: 30, sx: 1, sy: 1, so: 1, ph: 0.2 },
  { at: [-20, 300], r: 120, ax: 50, ay: 30, sx: 2, sy: 1, so: 1, ph: 0.65 },
];
// Far beyond the block, lights out of focus: soft discs in the hologram's
// colours (`c` indexes HOLO), placed on the screen, where the background
// shows, and much brighter at night.
const BOKEH = [
  { at: [44, 70], r: 14, c: 3 },
  { at: [212, 40], r: 20, c: 0 },
  { at: [290, 78], r: 12, c: 1 },
  { at: [404, 30], r: 18, c: 4 },
  { at: [470, 84], r: 11, c: 1 },
  { at: [130, 26], r: 15, c: 3 },
];

/** Focus `k` at loop time t: its offset on screen and its strength. */
function focusAt(k, t) {
  const fo = FOCI[k];
  const [x, y] = fo.at;
  const a = 2 * Math.PI * (fo.sx * t + fo.ph);
  const b = 2 * Math.PI * (fo.sy * t + fo.ph * 1.7);
  const base = W(x, y, 0.4);
  const p = W(x + fo.ax * Math.sin(a), y + fo.ay * Math.cos(b), 0.4);
  const level = 0.5 - 0.5 * Math.cos(2 * Math.PI * (fo.so * t + fo.ph * 2.3));
  return { base, dx: p.x - base.x, dy: p.y - base.y, opacity: 0.15 + 0.85 * level };
}

// ---------------------------------------------------------------- SVG parts

/**
 * The inkwell on the desk, just in front of the window, so it stands up over
 * the horizon (Omar, 18-12-2026): where its base is on the screen and how
 * many pixels a unit of height takes there.
 */
function inkwellSpot() {
  const d = sub(unproject(104, 122, 400), CAM);
  const base = add(CAM, mul(d, (DESK - CAM.z) / d.z));
  const b = project(base);
  const t = project(add(base, v3(0, 0, 100)));
  return { x: b.x, y: b.y, k: (b.y - t.y) / 100 };
}

/**
 * The inkwell, drawn on the screen: a round glass bottle seen a little from
 * above, nearly full of ink, with a gold neck and no cap, so the ink shows.
 */
function inkwellSvg(id, M, mode) {
  const { x, y, k } = SCENE.inkwell;
  const e = 0.38; // how round the circles look from this angle
  const X = (u) => f2(x + u * k);
  const Y = (v) => f2(y - v * k);
  const R = (r) => `${f2(r * k)} ${f2(r * e * k)}`;
  const night = mode === 'night';
  const body = `M${X(-40)} ${Y(46)} L${X(-40)} ${Y(0)} A${R(40)} 0 0 0 ${X(40)} ${Y(0)} L${X(40)} ${Y(46)} C${X(40)} ${Y(60)} ${X(20)} ${Y(60)} ${X(18)} ${Y(66)} L${X(18)} ${Y(76)} A${R(18)} 0 0 0 ${X(-18)} ${Y(76)} L${X(-18)} ${Y(66)} C${X(-20)} ${Y(60)} ${X(-40)} ${Y(60)} ${X(-40)} ${Y(46)} Z`;
  const ink = `M${X(-37)} ${Y(34)} L${X(-37)} ${Y(3)} A${R(37)} 0 0 0 ${X(37)} ${Y(3)} L${X(37)} ${Y(34)} A${R(37)} 0 0 1 ${X(-37)} ${Y(34)} Z`;
  const neck = `M${X(-18)} ${Y(66)} A${R(18)} 0 0 0 ${X(18)} ${Y(66)} L${X(18)} ${Y(76)} A${R(18)} 0 0 0 ${X(-18)} ${Y(76)} Z`;
  return `<g filter="url(#${id}-inkwellsoft)">
    <ellipse cx="${X(6)}" cy="${Y(-1)}" rx="${f2(50 * k)}" ry="${f2(50 * e * k)}" fill="#000000" opacity="${night ? 0.55 : 0.28}"/>
    <path d="${body}" fill="${night ? '#1a2a30' : '#e4eef2'}" opacity="${night ? 0.9 : 0.75}"/>
    <path d="${ink}" fill="${M.ink[0]}"/>
    <ellipse cx="${X(0)}" cy="${Y(34)}" rx="${f2(37 * k)}" ry="${f2(37 * e * k)}" fill="${M.ink[0]}"/>
    <ellipse cx="${X(-10)}" cy="${Y(35)}" rx="${f2(16 * k)}" ry="${f2(4 * k)}" fill="${M.ink[1]}" opacity="0.75"/>
    <path d="${body}" fill="none" stroke="${night ? '#9bb3b8' : '#5a6a70'}" stroke-width="${f2(1.6 * k)}"/>
    <path d="M${X(-31)} ${Y(8)} L${X(-31)} ${Y(48)}" stroke="#ffffff" stroke-width="${f2(4.5 * k)}" stroke-linecap="round" opacity="${night ? 0.5 : 0.9}"/>
    <path d="M${X(-25)} ${Y(56)} Q${X(-12)} ${Y(62)} ${X(-6)} ${Y(62)}" fill="none" stroke="#ffffff" stroke-width="${f2(2.5 * k)}" stroke-linecap="round" opacity="0.7"/>
    <path d="M${X(31)} ${Y(14)} L${X(31)} ${Y(32)}" stroke="#ffffff" stroke-width="${f2(2.4 * k)}" stroke-linecap="round" opacity="0.55"/>
    <path d="${neck}" fill="url(#${id}-inkwellgold)"/>
    <ellipse cx="${X(0)}" cy="${Y(76)}" rx="${f2(18 * k)}" ry="${f2(18 * e * k)}" fill="${C.goldLight}"/>
    <ellipse cx="${X(0)}" cy="${Y(76.5)}" rx="${f2(13 * k)}" ry="${f2(13 * e * k)}" fill="${M.ink[0]}"/>
    <path d="M${X(-13)} ${Y(73)} L${X(-13)} ${Y(68)}" stroke="${C.goldGlint}" stroke-width="${f2(2.6 * k)}" stroke-linecap="round"/>
  </g>`;
}

const SCENE = (() => {
  const nib = nibGeometry();
  const lines = LIGHTS.map((_, i) => lightStreak(i));
  const keyLine = reflectionLine(KEY, 120);
  // Depth of field, as in a macro photo: the camera is focused on the
  // signature, at the near margin of the page. The distance along the desk,
  // away from the camera, mapped to the screen, says where it turns soft and
  // how soft it gets, so the blur runs level with the horizon.
  const along = (d) => project(mul(FH, d));
  const a = along(-300);
  const b = along(1400);
  const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const at = (y) => {
    const p = along(y);
    return clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2);
  };
  return {
    nib,
    lines,
    keyLine,
    engraving: engravingPaths(),
    details: nibDetails(),
    outline: nibOutline(),
    shadow: nibShadow(),
    holder: holderGeometry(),
    holderShadow: holderShadow(),
    page: pagePaths(),
    sig: signaturePaths(),
    inkwell: inkwellSpot(),
    tip: project(v3(0, 0, 0)),
    lamp: W(-40, 20, 0),
    focus: { a, b, at },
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

function defs(id, mode = 'day') {
  const M = MODES[mode];
  // One disc of prism rings per point of light, each starting its rings on
  // a different colour.
  const focusDefs = FOCI.map((_, k) => {
    const ring = HOLO.map((_, j) => HOLO[(j + k) % HOLO.length]);
    return `<radialGradient id="${id}-focus${k}">
      <stop offset="0" stop-color="#fff6dc" stop-opacity="0.8"/>
      <stop offset="0.16" stop-color="${ring[0]}" stop-opacity="0.85"/>
      <stop offset="0.36" stop-color="${ring[1]}" stop-opacity="0.75"/>
      <stop offset="0.56" stop-color="${ring[2]}" stop-opacity="0.55"/>
      <stop offset="0.76" stop-color="${ring[3]}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${ring[4]}" stop-opacity="0"/>
    </radialGradient>`;
  }).join('');
  // Depth of field: how much of the soft and the very soft copy of the scene
  // shows, along the line from near to far.
  const { a, b, at } = SCENE.focus;
  const lamp = SCENE.lamp;
  const axisGradient = (name, stops) => `<linearGradient id="${id}-${name}" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" gradientUnits="userSpaceOnUse">
      ${stops.map(([y, c, o]) => `<stop offset="${f2(at(y))}" stop-color="${c}" stop-opacity="${o}"/>`).join('')}
    </linearGradient>`;
  const dofMask = (name, stops) => `<linearGradient id="${id}-${name}g" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" gradientUnits="userSpaceOnUse">
      ${stops.map(([s, o]) => `<stop offset="${f2(at(s))}" stop-color="#ffffff" stop-opacity="${o}"/>`).join('')}
    </linearGradient>
    <mask id="${id}-${name}" maskUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640">
      <rect x="-64" y="-64" width="640" height="640" fill="url(#${id}-${name}g)"/>
    </mask>`;
  const blur = (name, sd) =>
    `<filter id="${id}-${name}" filterUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
  return `<defs>
    ${axisGradient('desk', [[-200, M.deskNear, 1], [WALL_D, M.deskMid, 1]])}
    ${axisGradient('fade', [[400, M.far, 0], [600, M.far, 0.12], [900, M.far, 0.2], [1400, M.far, 0.28]])}
    <linearGradient id="${id}-sky" x1="0" y1="-64" x2="0" y2="${f(SCENE.page.glassBottom)}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${M.sky[0]}"/>
      <stop offset="0.6" stop-color="${M.sky[1]}"/>
      <stop offset="1" stop-color="${M.sky[2]}"/>
    </linearGradient>
    <clipPath id="${id}-glass"><path d="${SCENE.page.glass}"/></clipPath>
    <radialGradient id="${id}-paper" cx="${f(lamp.x)}" cy="${f(lamp.y)}" r="560" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${M.paper[0]}"/>
      <stop offset="0.45" stop-color="${M.paper[1]}"/>
      <stop offset="1" stop-color="${M.paper[2]}"/>
    </radialGradient>
    <radialGradient id="${id}-vignette" cx="${f(lamp.x)}" cy="${f(lamp.y)}" r="420" gradientUnits="userSpaceOnUse">
      <stop offset="0.45" stop-color="${M.vignette[0]}" stop-opacity="0"/>
      <stop offset="1" stop-color="${M.vignette[0]}" stop-opacity="${M.vignette[1]}"/>
    </radialGradient>
    <radialGradient id="${id}-bokeh">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.9"/>
      <stop offset="0.7" stop-color="#ffffff" stop-opacity="0.75"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <mask id="${id}-holomask" maskUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640" >
      <use href="#${id}-art1" fill="#ffffff" stroke="#ffffff"/>
      <use href="#${id}-whites" fill="#000000"/>
      <use href="#${id}-over" fill="#ffffff"/>
      <use href="#${id}-art2" stroke="#ffffff"/>
    </mask>
    ${focusDefs}
    ${dofMask('dofm1', [[-260, 1], [-200, 0], [110, 0], [170, 1]])}
    ${dofMask('dofm2', [[-300, 1], [-240, 0], [180, 0], [280, 1]])}
    ${dofMask('dofm3', [[380, 0], [500, 1]])}
    ${dofMask('dofm4', [[520, 0], [640, 1]])}
    ${blur('dof1', 1.4)}
    ${blur('dof2', 2.2)}
    ${blur('dof3', 4)}
    ${blur('dof4', 5.5)}
    <filter id="${id}-grain" filterUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.43  0 0 0 0 0.4  0 0 0 0.55 -0.18"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter>
    ${blur('blur2', 2)}
    ${blur('blur4', 4)}
    ${blur('blur8', 8)}
    ${blur('soft', 1.1)}
    ${blur('inkwellsoft', 1.6)}
    <linearGradient id="${id}-inkwellgold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.goldDeep}"/>
      <stop offset="0.3" stop-color="${C.goldLight}"/>
      <stop offset="0.65" stop-color="${C.gold}"/>
      <stop offset="1" stop-color="${C.goldShadow}"/>
    </linearGradient>
    <clipPath id="${id}-nib"><path d="${SCENE.outline}"/></clipPath>
    <clipPath id="${id}-holder"><path d="${SCENE.holder.outline}"/></clipPath>
    <path id="${id}-sigpath" d="${SCENE.sig.body}"/>
    <path id="${id}-whites" d="${SCENE.page.white}"/>
    <path id="${id}-over" d="${SCENE.page.over}"/>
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
  </defs>`;
}

/** Light `i`'s brightness (0..1 of its shimmer) at loop time t (0..1). */
function lightLevel(i, t) {
  const l = LIGHTS[i];
  const c = Math.cos(2 * Math.PI * (l.speed * t + l.phase));
  return 1 - l.amp * (0.5 - 0.5 * c);
}

/**
 * The artwork on a 512 × 512 canvas. `frame.t` is the time through the loop
 * (0..1): it sets the points of light on the page, the shimmer of the
 * reflections and the sweep across the nib. The animated SVG drives the same
 * groups with CSS instead.
 */
function art(id, frame, mode = 'day') {
  const s = SCENE;
  const M = MODES[mode];
  const lightOpacity = (i) => (frame ? f2(lightLevel(i, frame.t)) : 1);
  const sweepX = frame ? f(-140 + 520 * ((frame.t * 1) % 1)) : 120;
  const ht = frame ? frame.t : 0;

  // The desk, the block (backing board and stack of sheets) and, far off,
  // out-of-focus points of light. Then the top sheet with the finished page.
  const p = s.page;
  const bokeh = BOKEH.map(({ at, r, c }) =>
    `<circle cx="${at[0]}" cy="${at[1]}" r="${r}" fill="${HOLO[c]}" opacity="${f2(M.bokeh * (0.45 + 0.1 * c))}"/>`,
  ).join('');
  const moon = M.moon
    ? `<circle cx="262" cy="${f(p.glassBottom - 58)}" r="30" fill="${M.moon}" opacity="0.18"/>
    <circle cx="262" cy="${f(p.glassBottom - 58)}" r="13" fill="${M.moon}"/>`
    : `<ellipse cx="150" cy="${f(p.glassBottom - 52)}" rx="70" ry="16" fill="#ffffff" opacity="0.75"/>
    <ellipse cx="420" cy="${f(p.glassBottom - 74)}" rx="90" ry="20" fill="#ffffff" opacity="0.6"/>`;
  const desk = `<rect x="-64" y="-64" width="640" height="640" fill="${M.far}"/>
    <path d="${p.wall}" fill="${M.wall}"/>
    <g clip-path="url(#${id}-glass)">
      <rect x="-64" y="-64" width="640" height="${f(p.glassBottom + 64)}" fill="url(#${id}-sky)"/>
      ${moon}
      <path d="${p.roofs}" fill="${M.roofs}"/>
      <path d="${p.trees}" fill="${M.trees}"/>
      ${M.lit ? `<path d="${p.lit}" fill="${M.lit}"/>` : ''}
    </g>
    <path d="${p.posts}" fill="${M.post}"/>
    <path d="${p.sillFront}" fill="${M.sill[1]}"/>
    <path d="${p.underSill}" fill="${M.underSill}"/>
    <path d="${p.sillTop}" fill="${M.sill[0]}"/>
    <path d="${p.desk}" fill="url(#${id}-desk)"/>
    <path d="${p.seam}" fill="${M.seam}" opacity="0.7"/>
    <path d="${p.desk}" fill="#ffffff" filter="url(#${id}-grain)" opacity="${mode === 'day' ? 0.5 : 0.12}"/>
    <path d="${p.shadow}" fill="#1c1812" opacity="${M.cast}" filter="url(#${id}-blur8)"/>`;
  const block = `<path d="${p.boardTop}" fill="${C.jade}"/>
    <path d="${p.boardFront}" fill="${C.jadeDeep}"/>
    <path d="${p.boardSide}" fill="#072a23"/>
    <path d="${p.front}" fill="${M.front}"/>
    <path d="${p.side}" fill="${M.side}"/>
    <path d="${p.leaves}" fill="none" stroke="${M.leaves}" stroke-width="0.5" opacity="0.8"/>`;
  const page = `<path d="${p.sheet}" fill="url(#${id}-paper)"/>
    <g clip-path="url(#${id}-pageclip)">
      <path d="${p.sheet}" fill="#ffffff" filter="url(#${id}-grain)" opacity="0.18"/>
      <g fill="${INK}" stroke="${INK}">
        <g id="${id}-art1">
          <path d="${p.fill}" stroke="none"/>
          <g fill="none" stroke-linecap="round">
            ${p.back.map((q) => `<path d="${q.d}" stroke-width="${q.w}"/>`).join('')}
          </g>
        </g>
      </g>
      <use href="#${id}-whites" fill="${M.white}"/>
      <use href="#${id}-over" fill="${INK}"/>
      <g stroke="${INK}">
        <g id="${id}-art2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <use href="#${id}-whites" stroke-width="0.7"/>
          ${p.strokes.map((q) => `<path d="${q.d}" stroke-width="${q.w}"/>`).join('')}
          <path d="${p.frames}" stroke-width="${p.frameWidth}" stroke-linejoin="miter"/>
        </g>
      </g>
    </g>
    <path d="${p.edges}" fill="none" stroke="${M.edge}" stroke-width="1.2" opacity="0.9"/>`;

  // The signature: wet black ink, a gloss along its thick strokes and the
  // hologram's colours caught on it.
  const sig = s.sig;
  const sigLights = LIGHTS.map((l, i) => {
    const run = sig.thick[i % Math.max(1, sig.thick.length)];
    if (!run) return '';
    const k = Math.floor(run.length * (0.2 + 0.08 * (i % 3)));
    const seg = run.slice(k, Math.min(run.length, k + 6)).map((q) => ({ x: q.x + 1.2, y: q.y - 0.4 }));
    if (seg.length < 2) return '';
    return `<g class="pp-l${i}" opacity="${f2(0.6 * lightOpacity(i))}">
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="${l.color}" stroke-width="3" stroke-linecap="round" opacity="0.7" filter="url(#${id}-soft)"/>
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="${l.color}" stroke-width="1.1" stroke-linecap="round"/>
      <path d="${planeLine(seg, 0.6)}" fill="none" stroke="#ffffff" stroke-width="0.6" stroke-linecap="round" opacity="0.8"/>
    </g>`;
  }).join('');
  const penLines = (list, color) =>
    list.map((q) => `<path d="${q.d}" fill="none" stroke="${color}" stroke-width="${q.w}" stroke-linecap="square" stroke-linejoin="miter"/>`).join('');
  const inkLayer = `<path d="${sig.shadow}" fill="${M.tag}"/>
    ${penLines(sig.shadowPens, M.tag)}
    <use href="#${id}-sigpath" fill="#0b0d10"/>
    ${penLines(sig.pens, '#0b0d10')}
    <g clip-path="url(#${id}-sig)">
      <path d="${sig.gloss}" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.35"/>
      ${sigLights}
    </g>
    <ellipse cx="${f(sig.pool.x - 1)}" cy="${f(sig.pool.y + 1)}" rx="5.5" ry="2.6" fill="#0b0d10"/>
    <ellipse cx="${f(sig.pool.x - 2.5)}" cy="${f(sig.pool.y)}" rx="2" ry="0.8" fill="#ffffff" opacity="0.6"/>`;

  // The hologram: points of light over everything drawn on the page, the
  // panels and the signature alike, and a faint glow of them on the paper.
  const foci = (fill) => FOCI.map((fo, k) => {
    const st = focusAt(k, ht);
    const r = f(fo.r * scaleAt(fo.at[0], fo.at[1]));
    return `<g transform="translate(${f(st.base.x)} ${f(st.base.y)})" style="mix-blend-mode:screen">
        <g class="pp-o${k}" transform="translate(${f(st.dx)} ${f(st.dy)})" opacity="${f2(st.opacity)}"><circle r="${r}" fill="${fill(k)}"/></g>
      </g>`;
  }).join('');
  const holo = `<g clip-path="url(#${id}-pageclip)">
      <g opacity="${M.glow}" style="isolation:isolate">${foci((k) => `url(#${id}-focus${k})`)}</g>
      <g mask="url(#${id}-holomask)"><g opacity="${M.holo}" style="isolation:isolate">${foci((k) => `url(#${id}-focus${k})`)}</g></g>
    </g>`;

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
  const shadow = `<path d="${s.shadow}" fill="#1c1812" opacity="${M.cast}" filter="url(#${id}-blur8)"/>
    <path d="${s.holderShadow}" fill="#1c1812" opacity="${f2(M.cast * 0.8)}" filter="url(#${id}-blur8)"/>
    <ellipse cx="${f(s.tip.x + 4)}" cy="${f(s.tip.y + 2)}" rx="8" ry="3.5" fill="#000000" opacity="0.4" filter="url(#${id}-blur2)"/>`;
  const h = s.holder;
  const holderLayer = `<g stroke-width="0.6" stroke-linejoin="round">${h.faces
    .map((q) => `<path fill="${q.color}" stroke="${q.color}" d="${poly(clipProject(q.quad))}"/>`)
    .join('')}</g>
    <path d="${h.mouth}" fill="#0b0f12"/>
    <g clip-path="url(#${id}-holder)">
      ${M.nibTint ? `<path d="${h.outline}" fill="#0b1220" opacity="${M.nibTint}"/>` : ''}
      <path d="${h.seam}" fill="none" stroke="#05090a" stroke-width="1.2" opacity="0.6"/>
      <path d="${h.text}" fill="none" stroke="#2a1606" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0.8 1)"/>
      <path d="${h.text}" fill="none" stroke="${C.gold}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${h.text}" fill="none" stroke="${C.goldGlint}" stroke-width="0.6" stroke-linecap="round" opacity="0.8" transform="translate(-0.3 -0.4)"/>
      <g class="pp-sweep" transform="translate(${sweepX} 0)">
        <rect x="0" y="-40" width="90" height="600" fill="url(#${id}-sweep)" transform="skewX(-30)" opacity="0.6"/>
      </g>
    </g>
    <path d="${h.outline}" fill="none" stroke="#05090a" stroke-width="1" stroke-linejoin="round" opacity="0.6"/>`;
  const nibLayer = `<g filter="url(#${id}-soft)" clip-path="url(#${id}-nib)" stroke-width="0.6" stroke-linejoin="round">${faces}</g>
    <g clip-path="url(#${id}-nib)">
      ${M.nibTint ? `<path d="${s.outline}" fill="#0b1220" opacity="${M.nibTint}"/>` : ''}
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

  // The desk, the block and the page are drawn once sharp, then four times
  // more, softer and softer with distance from the signature, as through a
  // macro lens; the far side fades into the light (Day) or the dark (Night).
  // The signature and the nib stay sharp in front of it all.
  const scene = `<g id="${id}-scene">${desk}${block}${page}${holo}${shadow}
    <rect x="-64" y="-64" width="640" height="640" fill="url(#${id}-fade)"/>
    <g style="mix-blend-mode:${mode === 'day' ? 'normal' : 'screen'}">${bokeh}</g></g>`;
  const dof = [1, 2, 3, 4].map((k) => `<use href="#${id}-scene" filter="url(#${id}-dof${k})" mask="url(#${id}-dofm${k})"/>`).join('');
  return `${scene}${dof}${inkwellSvg(id, M, mode)}${inkLayer}${holderLayer}${nibLayer}<rect width="512" height="512" fill="url(#${id}-vignette)"/>`;
}

// The rounded square and its double gold border, as in Omar's sketch: an
// outer and an inner gold ring with a dark groove between them.
const R_OUT = 112;
const INSET = 20; // where the picture starts inside the border
function frameDefs(id) {
  return `<clipPath id="${id}-tipshade"><circle cx="${f(SCENE.tip.x)}" cy="${f(SCENE.tip.y)}" r="70"/></clipPath>
    <clipPath id="${id}-square"><rect x="${INSET - 1}" y="${INSET - 1}" width="${514 - 2 * INSET}" height="${514 - 2 * INSET}" rx="${R_OUT - INSET + 1}"/></clipPath>`;
}
function goldBorder(id) {
  const ring = (inset, width, stroke, extra = '') =>
    `<rect x="${inset}" y="${inset}" width="${512 - 2 * inset}" height="${512 - 2 * inset}" rx="${R_OUT - inset}" fill="none" stroke="${stroke}" stroke-width="${width}"${extra}/>`;
  return `${ring(10, 20, C.goldShadow)}
  ${ring(5, 9, `url(#${id}-gold)`)}
  ${ring(16.5, 6, `url(#${id}-gold)`)}
  ${ring(0.75, 1.5, C.goldShadow, ' opacity="0.9"')}
  ${ring(19.6, 1.2, C.goldShadow)}
  ${ring(2.4, 0.8, C.goldGlint, ' opacity="0.6"')}
  ${ring(14.2, 0.7, C.goldGlint, ' opacity="0.5"')}`;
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
  // Each point of light on the page, sampled through the loop.
  const STEPS = 16;
  const foci = FOCI.map((_, k) => {
    const frames = Array.from({ length: STEPS + 1 }, (_, j) => {
      const st = focusAt(k, j / STEPS);
      return `${f((j / STEPS) * 100)}% { transform: translate(${f(st.dx)}px, ${f(st.dy)}px); opacity: ${f2(st.opacity)}; }`;
    }).join(' ');
    return `.pp-o${k} { animation: pp-o${k} ${LOOP_SECONDS}s linear infinite; }
    @keyframes pp-o${k} { ${frames} }`;
  }).join('\n    ');
  return `<style>
    ${rules}
    .pp-sweep { animation: pp-sweep ${LOOP_SECONDS}s linear infinite; }
    ${foci}
    @keyframes pp-sweep { from { transform: translate(-140px, 0px); } to { transform: translate(380px, 0px); } }
    @media (prefers-reduced-motion: reduce) {
      ${LIGHTS.map((_, i) => `.pp-l${i}`).join(', ')}, ${FOCI.map((_, k) => `.pp-o${k}`).join(', ')}, .pp-sweep { animation: none; }
    }
  </style>`;
})();

const STILL = { t: 0.62 };

/** Icon with the gold rounded-square frame ("any" purpose, favicon, in-app logo). */
export function roundSvg({ id = 'pp', frame = STILL, animated = false, mode = 'day' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${animated ? ANIMATION_CSS : ''}
  ${defs(id, mode).replace('</defs>', `${frameDefs(id)}</defs>`)}
  <g clip-path="url(#${id}-square)">${art(id, animated ? null : frame, mode)}</g>
  ${goldBorder(id)}
</svg>
`;
}

/**
 * Full-bleed square for maskable icons: the platform crops it to its own
 * shape, so it carries no border and the nib tip sits inside the safe zone.
 */
export function squareSvg({ id = 'ppm', frame = STILL, mode = 'day' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${defs(id, mode).replace('</defs>', `${frameDefs(id)}</defs>`)}
  <g transform="translate(256 256) scale(1.04) translate(-256 -256)">${art(id, frame, mode)}</g>
</svg>
`;
}

/**
 * Apple touch icon: iOS rounds the corners itself, so the gold border runs
 * along that curve and the corners are filled with gold instead of left clear.
 */
export function appleSvg({ id = 'ppa', frame = STILL, mode = 'day' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${defs(id, mode).replace('</defs>', `${frameDefs(id)}</defs>`)}
  <rect width="512" height="512" fill="${C.goldDeep}"/>
  <g clip-path="url(#${id}-square)">${art(id, frame, mode)}</g>
  ${goldBorder(id)}
</svg>
`;
}

/** Frame `i` of `n` of the loop, matching the CSS animation. */
const loopFrame = (i, n) => ({ t: i / n });

async function main() {
  const round = roundSvg();
  const roundNight = roundSvg({ id: 'ppn', mode: 'night' });
  const square = squareSvg();
  const apple = appleSvg();
  writeFileSync('public/icon.svg', round);
  writeFileSync('public/icon-night.svg', roundNight);
  writeFileSync('public/favicon.svg', round);
  writeFileSync('public/favicon-night.svg', roundNight);
  writeFileSync('public/icon-maskable.svg', square);
  writeFileSync('public/icon-animated.svg', roundSvg({ id: 'ppx', animated: true }));
  writeFileSync('public/icon-animated-night.svg', roundSvg({ id: 'ppy', animated: true, mode: 'night' }));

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
  writeFileSync('docs/identidad-visual/icono-512-noche.png', render(roundNight, 512));
  console.log('Icons written to public/');

  if (!process.argv.includes('--gif')) return;
  for (const [mode, name] of [['day', 'icono-animado.gif'], ['night', 'icono-animado-noche.gif']]) {
    writeGif(mode, `docs/identidad-visual/${name}`, render);
  }
}

/** The animated icon as a looping GIF (needs ImageMagick's `convert`). */
function writeGif(mode, file, render) {
  const n = 40;
  const dir = mkdtempSync(join(tmpdir(), 'pp-gif-'));
  try {
    const files = [];
    for (let i = 0; i < n; i++) {
      const frameFile = join(dir, `f${String(i).padStart(3, '0')}.png`);
      writeFileSync(frameFile, render(roundSvg({ id: `g${i}`, frame: loopFrame(i, n), mode }), 384, '#0a1412'));
      files.push(frameFile);
    }
    const delay = String(Math.round((LOOP_SECONDS * 100) / n)); // centiseconds
    // One shared 256-colour palette for every frame keeps the metal smooth;
    // an ordered dither stays put from frame to frame, so the GIF stays small.
    const palette = join(dir, 'palette.png');
    execFileSync('convert', [...files, '+append', '-colors', '256', '-unique-colors', palette]);
    execFileSync('convert', [
      '-delay', delay, '-loop', '0', ...files,
      '-ordered-dither', 'o8x8,32', '-remap', palette,
      '-layers', 'OptimizeTransparency', file,
    ]);
    console.log(`GIF written to ${file}`);
  } catch (err) {
    console.log('Could not write the GIF (needs ImageMagick `convert`):', err.message);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
