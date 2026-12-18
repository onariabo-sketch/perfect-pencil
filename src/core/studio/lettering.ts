/**
 * Lettering: speech balloons and free text on the «Diálogos» layer.
 *
 * A balloon is data (text, size, style, tail), never pixels, so it stays
 * editable: the words can change at any time and the balloon grows to fit.
 * Pure functions like the other layer helpers: the same drawing comes back
 * when nothing changes, so no empty undo step is recorded. Measuring text
 * needs a canvas, so it is passed in (`Measure`); tests use a fixed width.
 */
import { addLayer, moveLayer, setActiveLayer } from './layers';
import { MAX_LAYERS, type Drawing, type Layer } from './types';
import type { Vec } from './view';

export const BALLOON_STYLES = ['speech', 'thought', 'shout', 'whisper', 'narration', 'plain'] as const;
export type BalloonStyle = (typeof BALLOON_STYLES)[number];

/** One balloon or caption. Positions and sizes are in page units. */
export interface TextBalloon {
  id: string;
  /** Centre of the text block. */
  x: number;
  y: number;
  /** Width the text wraps at. */
  w: number;
  text: string;
  /** Letter size (line height is a little more). */
  size: number;
  style: BalloonStyle;
  /** Tip of the tail, for the styles that have one; absent means no tail. */
  tail?: Vec;
}

/** Width of `text` set at `size`, in page units. */
export type Measure = (text: string, size: number) => number;

/** Fixed id of the lettering layer. */
export const LETTERING_LAYER_ID = 'lettering';
export const MAX_TEXTS = 80;
export const MAX_TEXT_LENGTH = 600;
export const MIN_TEXT_SIZE = 12;
export const MAX_TEXT_SIZE = 240;
export const MIN_TEXT_WIDTH = 40;
/** Line height as a share of the letter size. */
export const LINE_HEIGHT = 1.2;
/** Styles that can point at who speaks or thinks. */
export const TAILED: readonly BalloonStyle[] = ['speech', 'thought', 'shout', 'whisper'];

export const letteringLayer = (d: Drawing): Layer | undefined => d.layers.find((l) => l.id === LETTERING_LAYER_ID);
export const textsOf = (d: Drawing): readonly TextBalloon[] => letteringLayer(d)?.texts ?? [];

/** Whether the lettering layer can be added (it needs a free layer slot). */
export const canAddLettering = (d: Drawing) => !!letteringLayer(d) || d.layers.length < MAX_LAYERS;

/** Creates the lettering layer on top of the others. The layer the user draws on stays active. */
export function openLetteringLayer(d: Drawing, name: string): Drawing {
  if (letteringLayer(d)) return d;
  const added = addLayer(d, LETTERING_LAYER_ID, name);
  if (added === d) return d;
  return setActiveLayer(moveLayer(added, LETTERING_LAYER_ID, added.layers.length - 1), d.activeLayerId);
}

/** Why the balloons can't change now, or null when they can. */
export function letteringBlock(d: Drawing): 'locked' | 'hidden' | null {
  const l = letteringLayer(d);
  if (!l) return null;
  if (l.locked) return 'locked';
  if (!l.visible) return 'hidden';
  return null;
}

function withTexts(d: Drawing, fn: (texts: readonly TextBalloon[]) => readonly TextBalloon[]): Drawing {
  const layer = letteringLayer(d);
  if (!layer || layer.locked || !layer.visible) return d;
  const before = layer.texts ?? [];
  const after = fn(before);
  if (after === before) return d;
  return {
    ...d,
    layers: d.layers.map((l) => (l === layer ? { ...l, texts: after.length ? [...after] : undefined } : l)),
  };
}

export const canAddText = (d: Drawing) => textsOf(d).length < MAX_TEXTS;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Keeps a balloon's numbers in range (size, width, text length). */
export function tidyBalloon(b: TextBalloon): TextBalloon {
  const size = clamp(b.size, MIN_TEXT_SIZE, MAX_TEXT_SIZE);
  const w = Math.max(MIN_TEXT_WIDTH, b.w);
  const text = b.text.length > MAX_TEXT_LENGTH ? b.text.slice(0, MAX_TEXT_LENGTH) : b.text;
  const tail = TAILED.includes(b.style) ? b.tail : undefined;
  if (size === b.size && w === b.w && text === b.text && tail === b.tail) return b;
  const out: TextBalloon = { ...b, size, w, text };
  if (tail) out.tail = tail;
  else delete out.tail;
  return out;
}

export function addText(d: Drawing, b: TextBalloon): Drawing {
  return withTexts(d, (ts) => (ts.length >= MAX_TEXTS || ts.some((t) => t.id === b.id) ? ts : [...ts, tidyBalloon(b)]));
}

/** Replaces the balloon with the same id. */
export function putText(d: Drawing, b: TextBalloon): Drawing {
  return withTexts(d, (ts) => {
    const at = ts.findIndex((t) => t.id === b.id);
    if (at < 0 || ts[at] === b) return ts;
    const next = tidyBalloon(b);
    return ts.map((t, i) => (i === at ? next : t));
  });
}

export function removeText(d: Drawing, id: string): Drawing {
  return withTexts(d, (ts) => (ts.some((t) => t.id === id) ? ts.filter((t) => t.id !== id) : ts));
}

/** Moves a balloon, its tail along with it. */
export function moveBalloon(b: TextBalloon, dx: number, dy: number): TextBalloon {
  const out: TextBalloon = { ...b, x: b.x + dx, y: b.y + dy };
  if (b.tail) out.tail = { x: b.tail.x + dx, y: b.tail.y + dy };
  return out;
}

/** A new balloon centred at `at`, sized for the page, with its tail down and to the left. */
export function newBalloon(id: string, at: Vec, page: { width: number; height: number }, style: BalloonStyle = 'speech'): TextBalloon {
  const size = Math.round(clamp(page.width * 0.02, MIN_TEXT_SIZE, MAX_TEXT_SIZE));
  const w = Math.round(page.width * 0.15);
  const x = clamp(at.x, w / 2, page.width - w / 2);
  const y = clamp(at.y, size * 2, page.height - size * 2);
  const b: TextBalloon = { id, x, y, w, text: '', size, style };
  if (TAILED.includes(style)) b.tail = { x: x - w * 0.3, y: y + size * 4 };
  return b;
}

/**
 * Breaks the text into lines no wider than `width`: at the line breaks the
 * user typed, then between words, and inside a word only when it alone is too wide.
 */
export function wrapText(text: string, width: number, size: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      const tryLine = line ? `${line} ${word}` : word;
      if (measure(tryLine, size) <= width) {
        line = tryLine;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      // A word wider than the column is cut where it no longer fits.
      let rest = word;
      while (measure(rest, size) > width && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut), size) > width) cut--;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines;
}

export interface TextLayout {
  lines: string[];
  /** Widest line. */
  width: number;
  height: number;
  /** Box of the text block, centred on the balloon. */
  box: { x0: number; y0: number; x1: number; y1: number };
}

/** Lines and box of a balloon's text. An empty balloon is laid out as «…» so it stays visible. */
export function layoutBalloon(b: TextBalloon, measure: Measure): TextLayout {
  const lines = wrapText(b.text.trim() ? b.text : '…', b.w, b.size, measure);
  const width = Math.max(b.size, ...lines.map((l) => measure(l, b.size)));
  const height = lines.length * b.size * LINE_HEIGHT;
  return {
    lines,
    width,
    height,
    box: { x0: b.x - width / 2, y0: b.y - height / 2, x1: b.x + width / 2, y1: b.y + height / 2 },
  };
}

/** Room between the text and the balloon's edge. */
export const paddingOf = (b: TextBalloon) => b.size * (b.style === 'narration' ? 0.6 : 0.5);

/**
 * Half-axes of the balloon's outline around its text: an ellipse through the
 * corners of the padded text box (√2 times its half size), or the box itself
 * for captions and plain text.
 */
export function balloonRadii(b: TextBalloon, layout: TextLayout): { rx: number; ry: number } {
  const pad = paddingOf(b);
  const hw = layout.width / 2 + pad;
  const hh = layout.height / 2 + pad;
  if (b.style === 'narration' || b.style === 'plain') return { rx: hw, ry: hh };
  return { rx: hw * Math.SQRT2, ry: hh * Math.SQRT2 };
}

/** Whether a page point lies on the balloon (inside its outline, `slack` wider). */
export function hitsBalloon(b: TextBalloon, at: Vec, measure: Measure, slack = 0): boolean {
  const { rx, ry } = balloonRadii(b, layoutBalloon(b, measure));
  const dx = at.x - b.x;
  const dy = at.y - b.y;
  if (b.style === 'narration' || b.style === 'plain') return Math.abs(dx) <= rx + slack && Math.abs(dy) <= ry + slack;
  return (dx / (rx + slack)) ** 2 + (dy / (ry + slack)) ** 2 <= 1;
}

/** Handle that changes the wrap width: on the right edge of the text block. */
export function widthHandle(b: TextBalloon, measure: Measure): Vec {
  const { rx } = balloonRadii(b, layoutBalloon(b, measure));
  return { x: b.x + rx, y: b.y };
}

/** New wrap width when the width handle is dragged to `at`. */
export function widthToward(b: TextBalloon, at: Vec): TextBalloon {
  const scale = b.style === 'narration' || b.style === 'plain' ? 1 : Math.SQRT2;
  const w = Math.max(MIN_TEXT_WIDTH, ((at.x - b.x) / scale - paddingOf(b)) * 2);
  return w === b.w ? b : { ...b, w: Math.round(w) };
}

/**
 * Where the tail leaves the balloon: two points on the outline either side of
 * the direction to the tip, `spread` of the smaller half-axis apart.
 */
export function tailBase(b: TextBalloon, rx: number, ry: number, spread = 0.45): [Vec, Vec] | null {
  if (!b.tail) return null;
  const dx = b.tail.x - b.x;
  const dy = b.tail.y - b.y;
  // Angle of the tip in the ellipse's own parameter, so the base sits on the outline.
  const t = Math.atan2(dy / ry, dx / rx);
  const half = (spread * Math.min(rx, ry)) / Math.max(rx, ry);
  const at = (a: number): Vec => ({ x: b.x + rx * 0.92 * Math.cos(a), y: b.y + ry * 0.92 * Math.sin(a) });
  return [at(t - half), at(t + half)];
}

/** Whether the tail's tip lies outside the balloon, so a tail can be drawn. */
export function tailShows(b: TextBalloon, rx: number, ry: number): boolean {
  if (!b.tail || !TAILED.includes(b.style)) return false;
  return ((b.tail.x - b.x) / rx) ** 2 + ((b.tail.y - b.y) / ry) ** 2 > 1.1;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks a balloon read from storage or a backup file. */
export function isTextBalloon(v: unknown): v is TextBalloon {
  if (!isObj(v)) return false;
  return (
    typeof v.id === 'string' &&
    isNum(v.x) &&
    isNum(v.y) &&
    isNum(v.w) &&
    v.w > 0 &&
    typeof v.text === 'string' &&
    v.text.length <= MAX_TEXT_LENGTH &&
    isNum(v.size) &&
    v.size >= MIN_TEXT_SIZE &&
    v.size <= MAX_TEXT_SIZE &&
    typeof v.style === 'string' &&
    (BALLOON_STYLES as readonly string[]).includes(v.style) &&
    (v.tail === undefined || (isObj(v.tail) && isNum(v.tail.x) && isNum(v.tail.y)))
  );
}
