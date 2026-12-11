import { describe, expect, it } from 'vitest';
import { formatObservation } from '../features/copilot/formatObservation';
import { analyzeWithRules } from './copilot/rulesCopilot';
import { assignBeat, updateScene } from './narrative/edit';
import { buildSamples } from './samples';
import { applyCut, emptyLayer0, layoutPanels, recognizeCut, type Layer0 } from './studio/panels';
import { sheetContext, sheetStatus } from './studio/sheets';
import { defaultTemplate, templateSize } from './studio/templates';
import { emptyDrawing, type Drawing, type Stroke } from './studio/types';
import type { Vec } from './studio/view';

/** Steps of the approved 90-second video script (docs/GUION_VIDEO.md) that are pure logic. */
const [, manga] = buildSamples({ storyboard: 'SB', manga: 'MG', testScene: 'TS' });
const narrative = manga!.narrative!;
const sceneFive = narrative.scenes[4]!;

describe('video script steps (docs/GUION_VIDEO.md)', () => {
  it('54–58 s: Formal → Informal keeps the same flat-tension observation with different words', () => {
    const [flat] = analyzeWithRules({ discipline: 'manga', narrative });
    expect(flat).toMatchObject({ rule: 'flatTension', params: { from: 3, to: 5, min: 5, max: 6 } });
    // The register is not a rule input: switching it only re-words the same observation.
    const formal = formatObservation(flat!, 'formal');
    const informal = formatObservation(flat!, 'informal');
    expect(formal).not.toBe(informal);
    for (const text of [formal, informal]) {
      expect(text).toMatch(/escenas 3 a 5/i);
      expect(text).toContain('5–6');
    }
  });

  it('58–66 s: scene 5 at tension 3 with the "Punto medio" beat clears both observations', () => {
    expect(sceneFive.title).toBe('Rutina en la isla');
    const fixed = assignBeat(updateScene(narrative, sceneFive.id, { tension: 3 }), sceneFive.id, 'midpoint');
    expect(analyzeWithRules({ discipline: 'manga', narrative: fixed })).toEqual([]);
  });

  it('66–74 s: "Dibujar esta escena" opens on a B4 page with scene 5 above it', () => {
    expect(manga!.discipline).toBe('manga');
    expect(defaultTemplate(manga!.discipline)).toBe('b4');
    expect(templateSize('b4')).toEqual({ width: 2570, height: 3640 });
    expect(sheetContext({ kind: 'scene', id: sceneFive.id }, narrative, undefined)).toMatchObject({
      kind: 'scene',
      number: 5,
      title: 'Rutina en la isla',
    });
  });

  it('74–80 s: two Capa Cero cuts split the B4 page into 2 and then 3 panels', () => {
    const page = templateSize(defaultTemplate('manga'));
    let counter = 0;
    const newId = () => `n${++counter}`;
    const hLine = (y: number): Vec[] =>
      Array.from({ length: 41 }, (_, i) => ({ x: 40 + ((page.width - 80) * i) / 40, y }));
    const cut = (layer: Layer0, stroke: Vec[]): Layer0 => {
      const r = recognizeCut(stroke, 20);
      if (!r.ok || r.kind !== 'line') throw new Error('cut not recognised as a line');
      const next = applyCut(layer, page, { id: newId(), kind: 'line', a: r.a, b: r.b }, stroke, newId);
      if (!next) throw new Error('cut refused');
      return next;
    };
    const one = cut(emptyLayer0('root'), hLine(page.height / 3));
    expect(layoutPanels(one, page, 'rtl')).toHaveLength(2);
    const two = cut(one, hLine((page.height * 2) / 3));
    expect(layoutPanels(two, page, 'rtl')).toHaveLength(3);
  });

  it('85–88 s: the scene 5 sheet goes from not started to sketch once there are strokes', () => {
    const blank = emptyDrawing('Capa 1', templateSize('b4'));
    expect(sheetStatus(undefined)).toBe('notStarted');
    expect(sheetStatus({ drawing: blank, inked: false, updatedAt: 1 })).toBe('notStarted');
    const stroke: Stroke = {
      id: 's1',
      tool: 'brush',
      color: '#16161a',
      size: 6,
      pressure: false,
      points: [{ x: 10, y: 10, p: 0.5, t: 0 }],
    };
    const drawn: Drawing = { ...blank, layers: [{ ...blank.layers[0]!, strokes: [stroke] }] };
    expect(sheetStatus({ drawing: drawn, inked: false, updatedAt: 2 })).toBe('sketch');
  });
});
