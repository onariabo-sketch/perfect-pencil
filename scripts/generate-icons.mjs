// Generates the Perfect Pencil app icon: a dark circle, the front of a gold
// manga G-pen nib entering from outside the frame, and the holographic ink
// stroke it has just drawn on the surface.
//
// Outputs (in public/):
//   icon.svg, favicon.svg       static round icon
//   icon-maskable.svg           static full-bleed square (maskable, Apple)
//   icon-animated.svg           same art with the ink's holographic shimmer
//                               animated in CSS (stops with reduced motion)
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
  nightMid: '#112521',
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

// Soft holographic spectrum: rose, amber, mint, sky, violet (back to rose so
// the repeating gradient loops without a seam).
const PRISM = ['#ff8fab', '#ffcf7a', '#9cf2c6', '#7cc8ff', '#b79bff', '#ff8fab'];
const PRISM_PERIOD = 170; // px of one full spectrum along the stroke
const LOOP_SECONDS = 3.2; // one holographic cycle

// Placement of the nib: tip on the surface, body leaving the frame up-right.
const TIP = { x: 206, y: 318 };
const NIB_ANGLE = -38; // degrees

const f = (n) => Number(n.toFixed(2));

// ---------------------------------------------------------------- ink stroke

function cubic(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/** A pressure stroke: thin entry, full belly, eased exit into the nib tip. */
function inkStroke() {
  // Control points relative to the tip, so the stroke always meets the nib.
  const at = (dx, dy) => ({ x: TIP.x + dx, y: TIP.y + dy });
  const p0 = at(-128, 66);
  const p1 = at(-84, -28);
  const p2 = at(-70, 148);
  const p3 = TIP;
  const n = 96;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(cubic(p0, p1, p2, p3, i / n));
  const left = [];
  const right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    // Pressure: rises fast, holds, then eases off toward the nib.
    const w = 0.5 + 12.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.4) + 1.4 * t;
    left.push(`${f(pts[i].x + nx * w)} ${f(pts[i].y + ny * w)}`);
    right.push(`${f(pts[i].x - nx * w)} ${f(pts[i].y - ny * w)}`);
  }
  return `M${left.join(' L')} L${right.reverse().join(' L')} Z`;
}

const INK = inkStroke();

// ---------------------------------------------------------------- G-pen nib

// Drawn along +x from the tip (0, 0); the far end is well outside the frame.
const NIB =
  'M0 0 C18 -3 58 -17 104 -32 C114 -35 121 -35 127 -38 C140 -46 162 -56 196 -63 L520 -86 ' +
  'L520 86 L196 63 C162 56 140 46 127 38 C121 35 114 35 104 32 C58 17 18 3 0 0 Z';

function defs(id) {
  const prismStops = PRISM.map(
    (c, i) => `<stop offset="${f(i / (PRISM.length - 1))}" stop-color="${c}"/>`,
  ).join('');
  return `<defs>
    <radialGradient id="${id}-bg" cx="0.4" cy="0.34" r="0.8">
      <stop offset="0" stop-color="${C.nightMid}"/>
      <stop offset="0.7" stop-color="${C.night}"/>
      <stop offset="1" stop-color="#040a09"/>
    </radialGradient>
    <linearGradient id="${id}-ring" x1="0.15" y1="0.05" x2="0.85" y2="0.95">
      <stop offset="0" stop-color="${C.jadeGlint}"/>
      <stop offset="0.3" stop-color="${C.jadeLight}"/>
      <stop offset="0.62" stop-color="${C.jadeDeep}"/>
      <stop offset="1" stop-color="${C.jade}"/>
    </linearGradient>
    <clipPath id="${id}-frame"><circle cx="256" cy="256" r="241"/></clipPath>
    <linearGradient id="${id}-metal" x1="0" y1="-86" x2="0" y2="86" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.goldShadow}"/>
      <stop offset="0.14" stop-color="${C.goldDeep}"/>
      <stop offset="0.3" stop-color="${C.gold}"/>
      <stop offset="0.4" stop-color="${C.goldGlint}"/>
      <stop offset="0.47" stop-color="${C.goldLight}"/>
      <stop offset="0.62" stop-color="${C.gold}"/>
      <stop offset="0.82" stop-color="${C.goldDeep}"/>
      <stop offset="1" stop-color="${C.goldShadow}"/>
    </linearGradient>
    <linearGradient id="${id}-depth" x1="120" y1="0" x2="420" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.night}" stop-opacity="0"/>
      <stop offset="1" stop-color="${C.night}" stop-opacity="0.55"/>
    </linearGradient>
    <linearGradient id="${id}-reflect" x1="0" y1="40" x2="0" y2="86" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.jadeLight}" stop-opacity="0"/>
      <stop offset="1" stop-color="${C.jadeLight}" stop-opacity="0.4"/>
    </linearGradient>
    <filter id="${id}-blur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="7"/>
    </filter>
    <clipPath id="${id}-inkclip"><path d="${INK}"/></clipPath>
    <linearGradient id="${id}-prism" x1="0" y1="0" x2="${PRISM_PERIOD}" y2="${f(PRISM_PERIOD * 0.45)}"
      gradientUnits="userSpaceOnUse" spreadMethod="repeat">
      ${prismStops}
    </linearGradient>
    <linearGradient id="${id}-band" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>`;
}

function star(x, y, r) {
  const k = r * 0.22;
  return `M${x} ${y - r} L${f(x + k)} ${f(y - k)} L${x + r} ${y} L${f(x + k)} ${f(y + k)} L${x} ${y + r} L${f(x - k)} ${f(y + k)} L${x - r} ${y} L${f(x - k)} ${f(y - k)} Z`;
}

/**
 * The artwork on a 512 × 512 canvas. `frame` holds prism and band (0..1
 * through one loop) and spark (0..1 brightness); the animated SVG drives the
 * same groups with CSS instead.
 */
function art(id, frame) {
  const prismX = f(-frame.prism * PRISM_PERIOD);
  const bandX = f(-60 + frame.band * 460);
  const sparkA = f(0.25 + 0.65 * frame.spark);
  const sparkB = f(0.25 + 0.65 * (1 - frame.spark));
  const nibAt = `translate(${TIP.x} ${TIP.y}) rotate(${NIB_ANGLE}) scale(0.86)`;
  const engraving = 'M168 -30 C180 -14 180 14 168 30 M184 -36 C198 -16 198 16 184 36';
  return `<g clip-path="url(#${id}-frame)">
    <g transform="${nibAt}" opacity="0.6" filter="url(#${id}-blur)">
      <path d="${NIB}" transform="matrix(1 0.1 0 1 6 4)" fill="#000000"/>
    </g>
    <g clip-path="url(#${id}-inkclip)">
      <g class="pp-prism" transform="translate(${prismX} 0)">
        <rect x="-200" y="200" width="${560 + PRISM_PERIOD}" height="280" fill="url(#${id}-prism)"/>
      </g>
      <g class="pp-band" transform="translate(${bandX} 0)">
        <rect x="0" y="200" width="70" height="280" fill="url(#${id}-band)" transform="skewX(-24)"/>
      </g>
    </g>
    <path d="${INK}" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="0.8"/>
    <g transform="${nibAt}">
      <path d="${NIB}" fill="url(#${id}-metal)"/>
      <path d="${NIB}" fill="url(#${id}-reflect)"/>
      <path d="${engraving}" fill="none" stroke="${C.goldShadow}" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
      <path d="${engraving}" fill="none" stroke="${C.goldGlint}" stroke-width="0.8" stroke-linecap="round" opacity="0.5" transform="translate(1.4 1.2)"/>
      <path d="M2 0 L117 0" stroke="${C.goldShadow}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M8 1.6 L116 1.6" stroke="${C.goldGlint}" stroke-width="0.8" stroke-linecap="round" opacity="0.6"/>
      <circle cx="126" cy="0" r="7.5" fill="${C.goldShadow}"/>
      <circle cx="126" cy="0" r="5.6" fill="${C.night}"/>
      <path d="M120.5 3.6 A7.5 7.5 0 0 0 131.5 3.6" fill="none" stroke="${C.goldGlint}" stroke-width="1.1" opacity="0.8"/>
      <path d="M8 -4 C48 -14 92 -28 104 -31.5" fill="none" stroke="${C.goldGlint}" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
      <path d="${NIB}" fill="url(#${id}-depth)"/>
      <path d="${NIB}" fill="none" stroke="${C.goldShadow}" stroke-width="1.4" stroke-linejoin="round" opacity="0.8"/>
    </g>
    <circle cx="${TIP.x}" cy="${TIP.y}" r="2.6" fill="${C.goldGlint}" opacity="0.9"/>
    <path class="pp-spark-a" d="${star(270, 402, 9)}" fill="#ffffff" opacity="${sparkA}"/>
    <path class="pp-spark-b" d="${star(98, 282, 6)}" fill="#ffffff" opacity="${sparkB}"/>
  </g>`;
}

function frameRing(id) {
  return `<circle cx="256" cy="256" r="244" fill="url(#${id}-bg)"/>
  <circle cx="256" cy="256" r="241.5" fill="none" stroke="url(#${id}-ring)" stroke-width="5"/>`;
}

const STILL = { prism: 0.18, band: 0.47, spark: 0.7 };

const ANIMATION_CSS = `<style>
    .pp-prism { animation: pp-prism ${LOOP_SECONDS}s linear infinite; }
    .pp-band { animation: pp-band ${LOOP_SECONDS}s ease-in-out infinite; }
    .pp-spark-a { animation: pp-spark ${LOOP_SECONDS}s ease-in-out infinite; }
    .pp-spark-b { animation: pp-spark ${LOOP_SECONDS}s ease-in-out ${LOOP_SECONDS / 2}s infinite; }
    @keyframes pp-prism { from { transform: translate(0px, 0px); } to { transform: translate(-${PRISM_PERIOD}px, 0px); } }
    @keyframes pp-band { from { transform: translate(-60px, 0px); } to { transform: translate(400px, 0px); } }
    @keyframes pp-spark { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.9; } }
    @media (prefers-reduced-motion: reduce) {
      .pp-prism, .pp-band, .pp-spark-a, .pp-spark-b { animation: none; }
    }
  </style>`;

/** Round icon with transparent corners ("any" purpose, favicon, in-app logo). */
export function roundSvg({ id = 'pp', frame = STILL, animated = false } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${animated ? ANIMATION_CSS : ''}
  ${defs(id)}
  ${frameRing(id)}
  ${art(id, frame)}
</svg>
`;
}

/**
 * Full-bleed square for maskable icons and the Apple touch icon: the platform
 * crops it to its own shape, so the circle sits inside the 80 % safe zone.
 */
export function squareSvg({ id = 'ppm', frame = STILL } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${defs(id)}
  <rect width="512" height="512" fill="${C.night}"/>
  <g transform="translate(256 256) scale(0.8) translate(-256 -256)">
    ${frameRing(id)}
    ${art(id, frame)}
  </g>
</svg>
`;
}

/** Frame `i` of `n` of the loop, matching the CSS animation. */
function loopFrame(i, n) {
  const t = i / n;
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  return { prism: t, band: ease(t), spark: 0.5 - 0.5 * Math.cos(2 * Math.PI * t) };
}

async function main() {
  const round = roundSvg();
  const square = squareSvg();
  writeFileSync('public/icon.svg', round);
  writeFileSync('public/favicon.svg', round);
  writeFileSync('public/icon-maskable.svg', square);
  writeFileSync('public/icon-animated.svg', roundSvg({ id: 'ppa', animated: true }));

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
    [square, 180, 'apple-touch-icon-180x180.png'],
  ];
  for (const [svg, size, name] of out) writeFileSync(`public/${name}`, render(svg, size));
  console.log('Icons written to public/');

  if (!process.argv.includes('--gif')) return;
  const n = 48;
  const dir = mkdtempSync(join(tmpdir(), 'pp-gif-'));
  try {
    const files = [];
    for (let i = 0; i < n; i++) {
      const file = join(dir, `f${String(i).padStart(3, '0')}.png`);
      writeFileSync(file, render(roundSvg({ id: `g${i}`, frame: loopFrame(i, n) }), 384, '#0a1412'));
      files.push(file);
    }
    const delay = String(Math.round((LOOP_SECONDS * 100) / n)); // centiseconds
    // One shared 256-colour palette for every frame keeps the metal smooth.
    const palette = join(dir, 'palette.png');
    execFileSync('convert', [...files, '+append', '-colors', '256', '-unique-colors', palette]);
    execFileSync('convert', [
      '-delay', delay, '-loop', '0', ...files,
      '-dither', 'FloydSteinberg', '-remap', palette,
      '-layers', 'OptimizeTransparency', 'docs/identidad-visual/icono-animado.gif',
    ]);
    console.log('GIF written to docs/identidad-visual/icono-animado.gif');
  } catch (err) {
    console.log('Could not write the GIF (needs ImageMagick `convert`):', err.message);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
