import { describe, expect, it } from 'vitest';
import {
  addText,
  balloonRadii,
  canAddLettering,
  hitsBalloon,
  layoutBalloon,
  LETTERING_LAYER_ID,
  letteringBlock,
  MAX_TEXT_LENGTH,
  moveBalloon,
  newBalloon,
  openLetteringLayer,
  putText,
  removeText,
  tailBase,
  textsOf,
  tidyBalloon,
  widthHandle,
  widthToward,
  wrapText,
  type Measure,
} from './lettering';
import { addLayer } from './layers';
import { emptyDrawing, MAX_LAYERS } from './types';
import { isDrawing } from './validate';

/** Every letter is half the size wide. */
const measure: Measure = (text, size) => text.length * size * 0.5;
const page = emptyDrawing('Capa 1');

describe('wrapText', () => {
  it('wraps between words at the column width', () => {
    expect(wrapText('hola que tal amigo', 40, 10, measure)).toEqual(['hola que', 'tal', 'amigo']);
  });
  it('keeps the line breaks the user typed', () => {
    expect(wrapText('¡Oye!\n\n¿Me escuchas?', 400, 10, measure)).toEqual(['¡Oye!', '', '¿Me escuchas?']);
  });
  it('cuts a word that alone is wider than the column', () => {
    const lines = wrapText('AAAAAAAAAAAA', 30, 10, measure);
    expect(lines.join('')).toBe('AAAAAAAAAAAA');
    expect(lines.every((l) => measure(l, 10) <= 30)).toBe(true);
  });
});

describe('balloon shape', () => {
  const b = { ...newBalloon('b1', { x: 1000, y: 800 }, page), text: 'Hola mundo' };
  it('lays the text out around the centre and shows «…» when empty', () => {
    const l = layoutBalloon(b, measure);
    expect(l.box.x0 + l.box.x1).toBeCloseTo(2 * b.x);
    expect(l.lines).toEqual(['Hola mundo']);
    expect(layoutBalloon({ ...b, text: '  ' }, measure).lines).toEqual(['…']);
  });
  it('hits inside the ellipse, not far outside it', () => {
    expect(hitsBalloon(b, { x: b.x, y: b.y }, measure)).toBe(true);
    expect(hitsBalloon(b, { x: b.x + 2000, y: b.y }, measure)).toBe(false);
  });
  it('sets the width from its handle', () => {
    const h = widthHandle(b, measure);
    const wider = widthToward(b, { x: h.x + 100, y: h.y });
    expect(wider.w).toBeGreaterThan(b.w);
    expect(widthToward(b, { x: b.x - 500, y: b.y }).w).toBeGreaterThan(0);
  });
  it('starts the tail on the outline, toward its tip', () => {
    const l = layoutBalloon(b, measure);
    const { rx, ry } = balloonRadii(b, l);
    const [p, q] = tailBase(b, rx, ry)!;
    for (const v of [p, q]) {
      expect(((v.x - b.x) / rx) ** 2 + ((v.y - b.y) / ry) ** 2).toBeLessThan(1);
      expect(v.y).toBeGreaterThan(b.y);
    }
  });
  it('moves the tail with the balloon', () => {
    const m = moveBalloon(b, 10, -5);
    expect(m.tail).toEqual({ x: b.tail!.x + 10, y: b.tail!.y - 5 });
  });
  it('drops the tail for captions and clamps sizes', () => {
    const t = tidyBalloon({ ...b, style: 'narration', size: 9999, text: 'x'.repeat(MAX_TEXT_LENGTH + 5) });
    expect(t.tail).toBeUndefined();
    expect(t.size).toBeLessThan(9999);
    expect(t.text.length).toBe(MAX_TEXT_LENGTH);
  });
});

describe('the «Diálogos» layer', () => {
  it('goes on top, leaves the active layer alone, and keeps balloons through a backup check', () => {
    const base = addLayer(page, 'l2', 'Capa 2');
    const d = openLetteringLayer({ ...base, activeLayerId: 'layer-1' }, 'Diálogos');
    expect(d.layers[d.layers.length - 1]!.id).toBe(LETTERING_LAYER_ID);
    expect(d.activeLayerId).toBe('layer-1');
    const b = { ...newBalloon('b1', { x: 300, y: 300 }, d), text: 'Hola' };
    const withB = addText(d, b);
    expect(textsOf(withB)).toHaveLength(1);
    expect(isDrawing(JSON.parse(JSON.stringify(withB)))).toBe(true);
    const changed = putText(withB, { ...b, text: 'Chao' });
    expect(textsOf(changed)[0]!.text).toBe('Chao');
    expect(putText(changed, textsOf(changed)[0]!)).toBe(changed);
    expect(textsOf(removeText(changed, 'b1'))).toHaveLength(0);
  });
  it('rejects a bad balloon in a backup', () => {
    const d = addText(openLetteringLayer(page, 'Diálogos'), newBalloon('b1', { x: 300, y: 300 }, page));
    const bad = JSON.parse(JSON.stringify(d));
    bad.layers[1].texts[0].style = 'laser';
    expect(isDrawing(bad)).toBe(false);
  });
  it('does nothing while the layer is locked', () => {
    const d = openLetteringLayer(page, 'Diálogos');
    const locked = { ...d, layers: d.layers.map((l) => (l.id === LETTERING_LAYER_ID ? { ...l, locked: true } : l)) };
    expect(letteringBlock(locked)).toBe('locked');
    expect(addText(locked, newBalloon('b1', { x: 1, y: 1 }, page))).toBe(locked);
  });
  it('needs a free layer slot', () => {
    let d = page;
    for (let i = 2; i <= MAX_LAYERS; i++) d = addLayer(d, `l${i}`, `Capa ${i}`);
    expect(canAddLettering(d)).toBe(false);
    expect(openLetteringLayer(d, 'Diálogos')).toBe(d);
  });
});
