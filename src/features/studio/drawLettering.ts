import {
  balloonRadii,
  layoutBalloon,
  LINE_HEIGHT,
  tailBase,
  tailShows,
  widthHandle,
  type Measure,
  type TextBalloon,
} from '../../core/studio/lettering';

/** System fonts with a hand-lettered feel (iPad, then Windows), then any sans. Nothing is bundled. */
const FAMILY = '"Chalkboard SE", "Comic Sans MS", "Comic Neue", system-ui, sans-serif';
const INK = '#16161a';
const PAPER = '#ffffff';
const HANDLE = '#2e86de';

export const fontFor = (size: number, style?: TextBalloon['style']) =>
  `${style === 'shout' ? '700' : style === 'whisper' ? 'italic 500' : '600'} ${size}px ${FAMILY}`;

let scratch: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();

/** Measures text with the lettering font (cached, sizes scale linearly). */
export const measureText: Measure = (text, size) => {
  let unit = widths.get(text);
  if (unit === undefined) {
    if (!scratch) scratch = document.createElement('canvas').getContext('2d');
    if (!scratch) return text.length * size * 0.55;
    scratch.font = fontFor(100);
    unit = scratch.measureText(text).width / 100;
    if (widths.size > 4000) widths.clear();
    widths.set(text, unit);
  }
  return unit * size;
};

const lineOf = (b: TextBalloon) => Math.max(1.5, b.size * 0.08);

/**
 * Path of the balloon's outline around the centre: its body, its tail, or
 * both (for the stroke; the two are filled apart so their overlap stays filled).
 */
function outline(ctx: CanvasRenderingContext2D, b: TextBalloon, rx: number, ry: number, part: 'all' | 'body' | 'tail') {
  ctx.beginPath();
  if (part !== 'tail') body(ctx, b, rx, ry);
  if (part !== 'body' && tailShows(b, rx, ry)) tail(ctx, b, rx, ry);
}

function body(ctx: CanvasRenderingContext2D, b: TextBalloon, rx: number, ry: number) {
  if (b.style === 'narration') {
    ctx.rect(b.x - rx, b.y - ry, 2 * rx, 2 * ry);
    return;
  }
  if (b.style === 'shout') {
    // Spikes all around: points alternate between the ellipse and a wider one.
    const n = Math.max(18, Math.round((rx + ry) / (b.size * 0.7)) * 2);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = i % 2 === 0 ? 1.18 : 0.95;
      const x = b.x + rx * k * Math.cos(a);
      const y = b.y + ry * k * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else if (b.style === 'thought') {
    // A cloud: bumps along the ellipse.
    const n = Math.max(9, Math.round((rx + ry) / (b.size * 1.1)));
    const bump = (Math.PI * (rx + ry)) / n / 1.6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = b.x + rx * 0.9 * Math.cos(a);
      const y = b.y + ry * 0.9 * Math.sin(a);
      ctx.moveTo(x + bump, y);
      ctx.arc(x, y, bump, 0, Math.PI * 2);
    }
    ctx.moveTo(b.x + rx * 0.9, b.y);
    ctx.ellipse(b.x, b.y, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(b.x + rx, b.y);
    ctx.ellipse(b.x, b.y, rx, ry, 0, 0, Math.PI * 2);
  }
}

function tail(ctx: CanvasRenderingContext2D, b: TextBalloon, rx: number, ry: number) {
  const tip = b.tail!;
  if (b.style === 'thought') {
    // Thought tails are a trail of shrinking bubbles.
    const edge = tailBase(b, rx, ry, 0)![0];
    for (let i = 0; i < 3; i++) {
      const k = 0.35 + i * 0.3;
      const x = edge.x + (tip.x - edge.x) * k;
      const y = edge.y + (tip.y - edge.y) * k;
      const r = b.size * (0.45 - i * 0.12);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    return;
  }
  const [p, q] = tailBase(b, rx, ry)!;
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(q.x, q.y);
  ctx.closePath();
}

/** Paints one balloon and its text, in page units, on a context already set to the page view. */
export function drawBalloon(ctx: CanvasRenderingContext2D, b: TextBalloon, measure: Measure = measureText) {
  const layout = layoutBalloon(b, measure);
  const { rx, ry } = balloonRadii(b, layout);
  const line = lineOf(b);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if (b.style !== 'plain') {
    outline(ctx, b, rx, ry, 'all');
    // Stroke twice as wide, then fill: the inner half of every line (and the
    // seam between the balloon and its tail) is covered, one clean outline is left.
    ctx.lineJoin = 'round';
    ctx.lineWidth = line * 2;
    ctx.strokeStyle = INK;
    if (b.style === 'whisper') ctx.setLineDash([b.size * 0.45, b.size * 0.3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PAPER;
    outline(ctx, b, rx, ry, 'body');
    ctx.fill();
    outline(ctx, b, rx, ry, 'tail');
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = fontFor(b.size, b.style);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineH = b.size * LINE_HEIGHT;
  const empty = !b.text.trim();
  if (empty) ctx.globalAlpha = 0.4;
  layout.lines.forEach((text, i) => {
    ctx.fillText(text, b.x, layout.box.y0 + lineH * (i + 0.5));
  });
  ctx.restore();
}

export function drawBalloons(ctx: CanvasRenderingContext2D, texts: readonly TextBalloon[]) {
  for (const b of texts) drawBalloon(ctx, b);
}

/** Outlines the selected balloon and draws its width and tail handles; `px` is one screen pixel in page units. */
export function drawBalloonHandles(ctx: CanvasRenderingContext2D, b: TextBalloon, px: number) {
  const { rx, ry } = balloonRadii(b, layoutBalloon(b, measureText));
  const pad = 6 * px;
  ctx.save();
  ctx.strokeStyle = HANDLE;
  ctx.lineWidth = 1.5 * px;
  ctx.setLineDash([6 * px, 5 * px]);
  ctx.strokeRect(b.x - rx - pad, b.y - ry - pad, 2 * (rx + pad), 2 * (ry + pad));
  ctx.setLineDash([]);
  const dot = (at: { x: number; y: number }, square: boolean) => {
    ctx.beginPath();
    if (square) ctx.rect(at.x - 6 * px, at.y - 6 * px, 12 * px, 12 * px);
    else ctx.arc(at.x, at.y, 7 * px, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2.5 * px;
    ctx.stroke();
  };
  dot(widthHandle(b, measureText), true);
  if (b.tail) dot(b.tail, false);
  ctx.restore();
}
