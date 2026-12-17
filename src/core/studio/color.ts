/**
 * Colour maths for the colour picker: conversions between #rrggbb and HSV,
 * the numbered palette, and the geometry of the colour wheel and the open
 * spectrum. Our own code (no library).
 */

/** Hue in degrees (0–360), saturation and value (brightness) from 0 to 1. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** True for a #rrggbb colour (the only form strokes store). */
export const isHex = (s: string): boolean => /^#[0-9a-f]{6}$/i.test(s);

/**
 * Reads what a person typed as a colour: «#abc», «abc», «#aabbcc» or «aabbcc»,
 * in any case. Returns #rrggbb in lower case, or null when it is not a colour.
 */
export function parseHex(input: string): string | null {
  const s = input.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) return `#${[...s].map((c) => c + c).join('')}`;
  if (/^[0-9a-f]{6}$/.test(s)) return `#${s}`;
  return null;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbToHex = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')}`;

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp01(s);
  const val = clamp01(v);
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  const [r, g, b] =
    hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/**
 * The numbered palette: 24 colours in four rows of six (greys, warm colours,
 * cool colours, skin tones), so a colour can be named by its number.
 * Our own choice of colours.
 */
export const NUMBERED_PALETTE: readonly string[] = [
  // Greys, black to white.
  '#16161a', '#3b3b42', '#6b6b73', '#9d9da5', '#cfcfd5', '#ffffff',
  // Warm.
  '#7a1f1f', '#c0392b', '#e8663d', '#f39c12', '#f2c14e', '#fff3b0',
  // Cool.
  '#1b4d3e', '#27ae60', '#7ed6a1', '#2e86de', '#1f3a93', '#8e44ad',
  // Skin tones, light to dark.
  '#fde3cf', '#f5c9a5', '#e0a37c', '#b9774f', '#8a5434', '#4e2e1e',
];

/**
 * Colour wheel: hue goes round the circle (red at the top, then clockwise to
 * yellow, green, blue), saturation grows from grey in the centre to full at
 * the rim. `dx`, `dy` are the offset from the centre over the radius, with y
 * pointing down as on screen; points beyond the rim count as on the rim.
 */
export function wheelToHs(dx: number, dy: number): { h: number; s: number } {
  const r = Math.hypot(dx, dy);
  if (r === 0) return { h: 0, s: 0 };
  let h = (Math.atan2(dx, -dy) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { h, s: Math.min(1, r) };
}

/** Where a hue and saturation sit on the wheel, as an offset over the radius. */
export function hsToWheel(h: number, s: number): { dx: number; dy: number } {
  const a = (h * Math.PI) / 180;
  return { dx: Math.sin(a) * s, dy: -Math.cos(a) * s };
}

/**
 * Open spectrum: every hue left to right (x from 0 to 1), and from white at
 * the top, through the full colour in the middle, to black at the bottom
 * (y from 0 to 1).
 */
export function spectrumToHsv(x: number, y: number): Hsv {
  const h = clamp01(x) * 360;
  const t = clamp01(y);
  return t <= 0.5 ? { h, s: t * 2, v: 1 } : { h, s: 1, v: 1 - (t - 0.5) * 2 };
}

/** Where a colour sits on the open spectrum (nearest point for colours that are not on it, like greys). */
export function hsvToSpectrum({ h, s, v }: Hsv): { x: number; y: number } {
  const x = (((h % 360) + 360) % 360) / 360;
  return { x, y: v < 1 ? 0.5 + (1 - v) / 2 : s / 2 };
}

/** Most recent colours kept by the picker. */
export const MAX_RECENT = 8;

/** Puts a colour first in the recent list, without repeats, keeping at most MAX_RECENT. */
export const pushRecent = (recent: readonly string[], color: string): string[] =>
  [color, ...recent.filter((c) => c !== color)].slice(0, MAX_RECENT);
