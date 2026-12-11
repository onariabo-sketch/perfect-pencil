import { describe, expect, it } from 'vitest';
import { DISCIPLINES } from '../project';
import { DEFAULT_MARGIN, emptyLayer0 } from './panels';
import {
  PAGE_TEMPLATES,
  TEMPLATE_IDS,
  canChangeTemplate,
  defaultTemplate,
  isTall,
  setTemplate,
  templateOf,
  templateSize,
} from './templates';
import { PAGE_HEIGHT, PAGE_WIDTH, emptyDrawing, type Drawing } from './types';
import { isDrawing } from './validate';

const withStroke = (d: Drawing): Drawing => ({
  ...d,
  layers: [{ ...d.layers[0]!, strokes: [{ id: 's', tool: 'brush', color: '#16161a', size: 6, pressure: false, points: [{ x: 1, y: 1, p: 1, t: 0 }] }] }],
});

describe('page templates', () => {
  it('uses the agreed format for each discipline', () => {
    expect(defaultTemplate('manga')).toBe('b4');
    expect(defaultTemplate('webtoon')).toBe('strip');
    expect(defaultTemplate('manhua')).toBe('strip');
    expect(defaultTemplate('comic')).toBe('a4');
    expect(defaultTemplate('storyboard')).toBe('wide');
    for (const d of DISCIPLINES) expect(TEMPLATE_IDS).toContain(defaultTemplate(d));
  });

  it('keeps paper proportions and the 16:9 frame', () => {
    const ratio = (id: keyof typeof PAGE_TEMPLATES) => PAGE_TEMPLATES[id].height / PAGE_TEMPLATES[id].width;
    expect(ratio('b4')).toBeCloseTo(364 / 257, 3);
    expect(ratio('a5')).toBeCloseTo(210 / 148, 3);
    expect(ratio('a4')).toBeCloseTo(297 / 210, 3);
    expect(PAGE_TEMPLATES.wide.width / PAGE_TEMPLATES.wide.height).toBeCloseTo(16 / 9, 6);
    expect(isTall(PAGE_TEMPLATES.strip)).toBe(true);
    for (const id of TEMPLATE_IDS) if (id !== 'strip') expect(isTall(PAGE_TEMPLATES[id])).toBe(false);
  });

  it('A4 is still the size of every page made before templates', () => {
    expect(templateSize('a4')).toEqual({ width: PAGE_WIDTH, height: PAGE_HEIGHT });
    const old = emptyDrawing('Capa 1');
    expect(templateOf(old)).toBe('a4');
  });

  it('starts a blank page with the template size, still a valid drawing', () => {
    for (const id of TEMPLATE_IDS) {
      const d = emptyDrawing('Capa 1', templateSize(id));
      expect(templateOf(d)).toBe(id);
      expect(isDrawing(d)).toBe(true);
    }
  });

  it('recognises an unknown size as no template', () => {
    expect(templateOf({ width: 1000, height: 1000 })).toBeUndefined();
  });

  it('changes the format of a blank page only', () => {
    const blank = emptyDrawing('Capa 1', templateSize('b4'));
    expect(canChangeTemplate(blank)).toBe(true);
    const a5 = setTemplate(blank, 'a5');
    expect(templateOf(a5)).toBe('a5');
    expect(a5.layers).toBe(blank.layers);

    const drawn = withStroke(blank);
    expect(canChangeTemplate(drawn)).toBe(false);
    expect(setTemplate(drawn, 'a5')).toBe(drawn);

    const paneled: Drawing = { ...blank, layer0: emptyLayer0('p1') };
    expect(paneled.layer0?.margin).toBe(DEFAULT_MARGIN);
    expect(canChangeTemplate(paneled)).toBe(false);
    expect(setTemplate(paneled, 'strip')).toBe(paneled);
  });

  it('returns the same page when the format does not change', () => {
    const blank = emptyDrawing('Capa 1', templateSize('wide'));
    expect(setTemplate(blank, 'wide')).toBe(blank);
  });
});
