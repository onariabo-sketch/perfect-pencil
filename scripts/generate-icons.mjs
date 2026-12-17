// Generates the Perfect Pencil app icon: a dark circle with a jade quill whose
// gold nib scratches the surface and leaves a prismatic (holographic) ink stroke.
//
// The SVG files are written with no dependencies. The PNG sizes the PWA needs
// are rendered only if the optional SVG renderer `@resvg/resvg-js` can be
// imported; it is NOT a project dependency. Without it, the script writes the
// SVGs and says how to render the PNGs.
//
//   npm run icons
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Brand colours (same values as the tokens in src/styles.css).
const C = {
  night: '#07110f',
  nightMid: '#10231f',
  jadeDeep: '#0a3a30',
  jade: '#14785f',
  jadeLight: '#3fb894',
  jadeGlint: '#a6ecd6',
  goldDeep: '#9a5418',
  gold: '#e39a3b',
  goldLight: '#f7c873',
  goldGlint: '#fff0c9',
};

// Soft holographic spectrum: rose, amber, mint, sky, violet.
const PRISM = ['#ff8fab', '#ffcf7a', '#9cf2c6', '#7cc8ff', '#b79bff'];

function defs(id) {
  const prismStops = PRISM.map(
    (c, i) => `<stop offset="${(i / (PRISM.length - 1)).toFixed(2)}" stop-color="${c}"/>`,
  ).join('');
  return `<defs>
    <radialGradient id="${id}-bg" cx="0.42" cy="0.36" r="0.75">
      <stop offset="0" stop-color="${C.nightMid}"/>
      <stop offset="1" stop-color="${C.night}"/>
    </radialGradient>
    <linearGradient id="${id}-ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.jadeGlint}" stop-opacity="0.9"/>
      <stop offset="0.35" stop-color="${C.jade}" stop-opacity="0.7"/>
      <stop offset="0.7" stop-color="${C.jadeDeep}" stop-opacity="0.6"/>
      <stop offset="1" stop-color="${C.jadeLight}" stop-opacity="0.8"/>
    </linearGradient>
    <linearGradient id="${id}-vane" x1="0" y1="-48" x2="0" y2="34" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.jadeDeep}"/>
      <stop offset="0.38" stop-color="${C.jade}"/>
      <stop offset="0.58" stop-color="${C.jadeGlint}"/>
      <stop offset="0.68" stop-color="${C.jadeLight}"/>
      <stop offset="1" stop-color="${C.jadeDeep}"/>
    </linearGradient>
    <linearGradient id="${id}-sheen" x1="80" y1="-40" x2="310" y2="30" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.45" stop-color="#ffffff" stop-opacity="0.18"/>
      <stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id}-nib" x1="0" y1="-16" x2="0" y2="16" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.goldDeep}"/>
      <stop offset="0.3" stop-color="${C.gold}"/>
      <stop offset="0.45" stop-color="${C.goldGlint}"/>
      <stop offset="0.6" stop-color="${C.goldLight}"/>
      <stop offset="1" stop-color="${C.goldDeep}"/>
    </linearGradient>
    <linearGradient id="${id}-ink" x1="82" y1="380" x2="206" y2="380" gradientUnits="userSpaceOnUse">
      ${prismStops}
    </linearGradient>
    <linearGradient id="${id}-inksheen" x1="120" y1="420" x2="170" y2="360" gradientUnits="userSpaceOnUse">
      <stop offset="0.3" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.45"/>
      <stop offset="0.7" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>`;
}

// The artwork, drawn for a 512 × 512 canvas centred on (256, 256).
function art(id) {
  // Quill drawn along +x from the nib tip (0, 0), then placed on the diagonal.
  const vane =
    'M78 -5 C118 -32 180 -52 236 -45 C264 -41 284 -26 298 -2 C258 12 210 32 160 34 C124 35 98 24 78 6 Z';
  // Fine barbs, angled toward the tip, and two splits cut into the vane.
  const barbs = [110, 140, 170, 200, 230, 260]
    .map((x) => `M${x} -2 L${x + 34} -60 M${x} 2 L${x + 26} 48`)
    .join(' ');
  const quill = `<g transform="translate(206 346) rotate(-50)">
      <clipPath id="${id}-vclip"><path d="${vane}"/></clipPath>
      <path d="${vane}" fill="url(#${id}-vane)"/>
      <g clip-path="url(#${id}-vclip)">
        <path d="${vane}" fill="url(#${id}-sheen)"/>
        <path d="${barbs}" stroke="#ffffff" stroke-width="1" opacity="0.16"/>
        <path d="M176 -6 L212 -66 M206 6 L232 52" stroke="${C.night}" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <path d="M66 0 C150 -3 230 -6 298 -2" stroke="${C.jadeGlint}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.9"/>
      <rect x="60" y="-9" width="22" height="18" rx="4" fill="${C.jadeDeep}" stroke="${C.jadeLight}" stroke-width="1.5"/>
      <path d="M0 0 C16 -5 38 -14 62 -14 L62 14 C38 14 16 5 0 0 Z" fill="url(#${id}-nib)"/>
      <path d="M5 0 L40 0" stroke="${C.goldDeep}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="43" cy="0" r="3.6" fill="${C.goldDeep}"/>
    </g>`;
  // Ink trail left by the nib on the surface: a tapered calligraphic swash that
  // ends at the tip, with a soft holographic sheen over the spectrum.
  const swash =
    'M82 352 C104 396 146 418 178 406 C194 400 202 378 206 346 C198 376 186 390 166 393 C134 397 104 386 82 352 Z';
  const ink = `<path d="${swash}" fill="url(#${id}-ink)"/>
    <path d="${swash}" fill="url(#${id}-inksheen)"/>
    <path d="M226 380 l2.4 -7 l2.4 7 l7 2.4 l-7 2.4 l-2.4 7 l-2.4 -7 l-7 -2.4 Z" fill="#ffffff" opacity="0.75"/>`;
  return `<g transform="translate(262 262) scale(1.12) translate(-250 -258)">${ink}${quill}</g>`;
}

/** Round icon with transparent corners ("any" purpose and favicon). */
export function roundSvg(id = 'pp') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${defs(id)}
  <circle cx="256" cy="256" r="244" fill="url(#${id}-bg)"/>
  <circle cx="256" cy="256" r="238" fill="none" stroke="url(#${id}-ring)" stroke-width="5"/>
  ${art(id)}
</svg>
`;
}

/**
 * Full-bleed square for maskable icons and the Apple touch icon: the platform
 * crops it to its own shape, so the circle sits inside the 80 % safe zone.
 */
export function squareSvg(id = 'ppm') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${defs(id)}
  <rect width="512" height="512" fill="${C.night}"/>
  <g transform="translate(256 256) scale(0.8) translate(-256 -256)">
    <circle cx="256" cy="256" r="244" fill="url(#${id}-bg)"/>
    <circle cx="256" cy="256" r="238" fill="none" stroke="url(#${id}-ring)" stroke-width="5"/>
    ${art(id)}
  </g>
</svg>
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const round = roundSvg();
  const square = squareSvg();
  writeFileSync('public/icon.svg', round);
  writeFileSync('public/favicon.svg', round);
  writeFileSync('public/icon-maskable.svg', square);

  let Resvg;
  try {
    ({ Resvg } = await import('@resvg/resvg-js'));
  } catch {
    console.log('SVG written to public/. To render the PNGs, run once:');
    console.log('  npm install --no-save @resvg/resvg-js && npm run icons');
    process.exit(0);
  }
  const render = (svg, size) =>
    new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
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
}
