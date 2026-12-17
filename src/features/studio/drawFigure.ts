import { projectFigure, type Figure } from '../../core/studio/mannequin';

/** Our own neutral look: light warm grey, lit from the top left. */
const LIGHT = ['#f1e8dc', '#e6dccd', '#d9cfc0'] as const;
const SHADE = ['#b9a993', '#a89780', '#9c8d79'] as const;
const LINE = '#6b5e4e';

/** Paints 3D mannequins (page units) on a context already set to the page view. */
export function drawFigures(ctx: CanvasRenderingContext2D, figures: readonly Figure[]) {
  for (const f of figures) drawFigure(ctx, f);
}

export function drawFigure(ctx: CanvasRenderingContext2D, f: Figure) {
  const { blobs } = projectFigure(f);
  const line = Math.max(0.6, f.scale * 0.35);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  for (const o of blobs) {
    const a = Math.max(o.a, 0.5);
    const b = Math.max(o.b, Math.min(a, 0.5 + line));
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, a, b, 0, 0, Math.PI * 2);
    // Light from the top left of the page, whatever the ellipse's turn.
    const lx = -Math.cos(o.angle) * a * 0.35 - Math.sin(o.angle) * b * 0.35;
    const ly = Math.sin(o.angle) * a * 0.35 - Math.cos(o.angle) * b * 0.35;
    const g = ctx.createRadialGradient(lx, ly, Math.min(a, b) * 0.1, 0, 0, Math.max(a, b) * 1.05);
    g.addColorStop(0, LIGHT[o.tone]!);
    g.addColorStop(1, SHADE[o.tone]!);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = line;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
