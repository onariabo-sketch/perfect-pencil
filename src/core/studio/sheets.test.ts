import { describe, expect, it } from 'vitest';
import { buildSamples } from '../samples';
import { isSceneSheets, normalizeSheets, sheetContext, sheetKey, sheetStatus, type SceneSheet } from './sheets';
import { emptyDrawing, type Drawing, type Stroke } from './types';

const stroke: Stroke = {
  id: 's1',
  tool: 'brush',
  color: '#16161a',
  size: 6,
  pressure: false,
  points: [{ x: 10, y: 10, p: 0.5, t: 0 }],
};
const drawn = (): Drawing => {
  const d = emptyDrawing('Capa 1');
  return { ...d, layers: [{ ...d.layers[0]!, strokes: [stroke] }] };
};
const sheet = (drawing: Drawing, inked = false): SceneSheet => ({ drawing, inked, updatedAt: 1 });

const [, manga, storyboard] = buildSamples({ storyboard: 'Salida', manga: 'Isla', testScene: 'Prueba' });

describe('scene sheets', () => {
  it('keys a sheet by kind and id', () => {
    expect(sheetKey({ kind: 'scene', id: 'a1' })).toBe('scene:a1');
    expect(sheetKey({ kind: 'shot', id: 'a1' })).toBe('shot:a1');
  });

  it('is not started without strokes, a sketch with strokes and inked only when marked', () => {
    expect(sheetStatus(undefined)).toBe('notStarted');
    expect(sheetStatus(sheet(emptyDrawing('Capa 1')))).toBe('notStarted');
    // Marked inked but emptied afterwards: there is nothing drawn.
    expect(sheetStatus(sheet(emptyDrawing('Capa 1'), true))).toBe('notStarted');
    expect(sheetStatus(sheet(drawn()))).toBe('sketch');
    expect(sheetStatus(sheet(drawn(), true))).toBe('inked');
  });

  it('counts strokes on any layer, hidden ones included', () => {
    const d = drawn();
    const hidden = { ...d, layers: [{ ...d.layers[0]!, visible: false }] };
    expect(sheetStatus(sheet(hidden))).toBe('sketch');
  });

  it('validates sheets read from a file', () => {
    expect(isSceneSheets({})).toBe(true);
    expect(isSceneSheets({ 'scene:a': sheet(drawn(), true), 'shot:b': sheet(emptyDrawing('Capa 1')) })).toBe(true);
    expect(isSceneSheets({ 'page:a': sheet(drawn()) })).toBe(false);
    expect(isSceneSheets({ 'scene:': sheet(drawn()) })).toBe(false);
    expect(isSceneSheets({ 'scene:a': { ...sheet(drawn()), inked: 'yes' } })).toBe(false);
    expect(isSceneSheets({ 'scene:a': { inked: false, updatedAt: 1 } })).toBe(false);
    expect(isSceneSheets([])).toBe(false);
    expect(isSceneSheets(null)).toBe(false);
  });

  it('opens a sheet saved without layers as one layer', () => {
    const legacy = { width: 2100, height: 2970, strokes: [stroke] };
    const out = normalizeSheets({ 'scene:a': { drawing: legacy, inked: true, updatedAt: 5 } }, 'Capa 1');
    expect(out['scene:a']!.drawing.layers).toHaveLength(1);
    expect(out['scene:a']!.drawing.layers[0]!.strokes).toEqual([stroke]);
    expect(out['scene:a']!.inked).toBe(true);
  });

  it('finds the scene a sheet belongs to, with its number, tension and summary', () => {
    const scene = manga!.narrative!.scenes[1]!;
    expect(sheetContext({ kind: 'scene', id: scene.id }, manga!.narrative, undefined)).toEqual({
      kind: 'scene',
      number: 2,
      title: scene.title,
      summary: scene.summary,
      tension: scene.tension,
    });
  });

  it('finds the shot a sheet belongs to, numbered like the shot cards', () => {
    const sb = storyboard!.storyboard!;
    const shot = sb.scenes[1]!.shots[2]!;
    expect(sheetContext({ kind: 'shot', id: shot.id }, undefined, sb)).toEqual({
      kind: 'shot',
      number: '2.3',
      heading: sb.scenes[1]!.heading,
      shot,
    });
  });

  it('returns nothing when the scene or shot was deleted', () => {
    expect(sheetContext({ kind: 'scene', id: 'gone' }, manga!.narrative, undefined)).toBeUndefined();
    expect(sheetContext({ kind: 'shot', id: 'gone' }, undefined, storyboard!.storyboard)).toBeUndefined();
    expect(sheetContext({ kind: 'scene', id: 'x' }, undefined, undefined)).toBeUndefined();
  });
});
