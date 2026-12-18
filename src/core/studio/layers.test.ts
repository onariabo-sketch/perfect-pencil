import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, serializeBackup, type ProjectBundle } from '../backup/format';
import { addStroke, clearDrawing, commit, redo, startHistory, undo } from './history';
import {
  activeLayer,
  addLayer,
  canAddLayer,
  drawBlock,
  moveLayer,
  nextLayerName,
  normalizeDrawing,
  removeLayer,
  renameLayer,
  setActiveLayer,
  setLayerLocked,
  setLayerOpacity,
  setLayerVisible,
} from './layers';
import { emptyDrawing, MAX_LAYER_NAME_LENGTH, MAX_LAYERS, type Drawing, type Stroke } from './types';
import { isAnyDrawing, isDrawing, isLegacyDrawing } from './validate';

const FIRST = 'Capa 1';
const nameFor = (n: number) => `Capa ${n}`;
const stroke = (id: string, tool: Stroke['tool'] = 'brush'): Stroke => ({
  id,
  tool,
  color: '#16161a',
  size: 10,
  pressure: false,
  points: [{ x: 10, y: 10, p: 1, t: 0 }],
});
const add = (d: Drawing, id: string) => addLayer(d, id, nextLayerName(d, nameFor));
const names = (d: Drawing) => d.layers.map((l) => l.name);
const strokeIds = (d: Drawing) => d.layers.map((l) => l.strokes.map((s) => s.id));

describe('normalizing drawings saved before layers', () => {
  it('turns the old strokes into "Capa 1" and keeps Capa Cero apart', () => {
    const layer0 = { margin: 90, gutter: 40, root: { kind: 'panel' as const, id: 'p' } };
    const legacy = { width: 2100, height: 2970, strokes: [stroke('a'), stroke('b')], layer0 };
    const d = normalizeDrawing(legacy, FIRST);
    expect(d.layers).toHaveLength(1);
    expect(d.layers[0]).toMatchObject({ name: FIRST, visible: true, locked: false, opacity: 1 });
    expect(strokeIds(d)).toEqual([['a', 'b']]);
    expect(d.activeLayerId).toBe(d.layers[0]!.id);
    expect(d.layer0).toBe(layer0);
    expect('strokes' in d).toBe(false);
    expect(isDrawing(d)).toBe(true);
  });

  it('leaves a layered drawing as it is and repairs a stale active layer', () => {
    const d = add(emptyDrawing(FIRST), 'l2');
    expect(normalizeDrawing(d, FIRST)).toBe(d);
    expect(normalizeDrawing({ ...d, activeLayerId: 'gone' }, FIRST).activeLayerId).toBe('l2');
  });
});

describe('layer limits and names', () => {
  it('adds up to 15 layers with default names, above the active one', () => {
    let d = emptyDrawing(FIRST);
    for (let i = 2; i <= MAX_LAYERS + 2; i++) d = add(d, `l${i}`);
    expect(d.layers).toHaveLength(MAX_LAYERS);
    expect(canAddLayer(d)).toBe(false);
    expect(MAX_LAYERS).toBe(15);
    expect(names(d)).toEqual(Array.from({ length: MAX_LAYERS }, (_, i) => `Capa ${i + 1}`));
    expect(d.activeLayerId).toBe(`l${MAX_LAYERS}`);
    // A new layer goes right above the active one, not always on top.
    let e = add(emptyDrawing(FIRST), 'l2');
    e = setActiveLayer(e, e.layers[0]!.id);
    e = add(e, 'l3');
    expect(e.layers.map((l) => l.id)).toEqual(['layer-1', 'l3', 'l2']);
  });

  it('skips a default name already in use', () => {
    let d = add(emptyDrawing(FIRST), 'l2');
    d = renameLayer(d, 'l2', 'Capa 3');
    expect(nextLayerName(d, nameFor)).toBe('Capa 4');
  });

  it('never removes the last layer; removing the active one picks the layer below', () => {
    const one = emptyDrawing(FIRST);
    expect(removeLayer(one, one.activeLayerId)).toBe(one);
    let d = add(add(one, 'l2'), 'l3');
    d = setActiveLayer(d, 'l2');
    d = removeLayer(d, 'l2');
    expect(d.layers.map((l) => l.id)).toEqual(['layer-1', 'l3']);
    expect(d.activeLayerId).toBe('layer-1');
    d = removeLayer(setActiveLayer(d, 'layer-1'), 'layer-1');
    expect(d.activeLayerId).toBe('l3');
  });

  it('renames with a trimmed, length-capped name and ignores empty names', () => {
    const d = emptyDrawing(FIRST);
    const id = d.activeLayerId;
    expect(renameLayer(d, id, '   ')).toBe(d);
    expect(names(renameLayer(d, id, '  Tinta   final '))).toEqual(['Tinta final']);
    expect(renameLayer(d, id, 'x'.repeat(100)).layers[0]!.name).toHaveLength(MAX_LAYER_NAME_LENGTH);
  });

  it('reorders, clamps opacity and returns the same drawing when nothing changes', () => {
    let d = add(add(emptyDrawing(FIRST), 'l2'), 'l3');
    d = moveLayer(d, 'l3', 0);
    expect(d.layers.map((l) => l.id)).toEqual(['l3', 'layer-1', 'l2']);
    expect(moveLayer(d, 'l3', 0)).toBe(d);
    expect(moveLayer(d, 'l3', 99).layers.map((l) => l.id)).toEqual(['layer-1', 'l2', 'l3']);
    expect(setLayerOpacity(d, 'l2', 1.7).layers[2]!.opacity).toBe(1);
    expect(setLayerOpacity(d, 'l2', -1).layers[2]!.opacity).toBe(0);
    expect(setLayerOpacity(d, 'l2', 0.456).layers[2]!.opacity).toBe(0.46);
    expect(setLayerOpacity(d, 'l2', 1)).toBe(d);
    expect(setLayerVisible(d, 'l2', true)).toBe(d);
    expect(setActiveLayer(d, 'nope')).toBe(d);
  });
});

describe('drawing on layers', () => {
  it('adds strokes (and eraser strokes) only to the active layer', () => {
    let d = add(emptyDrawing(FIRST), 'l2');
    d = addStroke(d, stroke('a'));
    d = setActiveLayer(d, 'layer-1');
    d = addStroke(d, stroke('erase', 'eraser'));
    expect(strokeIds(d)).toEqual([['erase'], ['a']]);
  });

  it('a locked or hidden layer takes no strokes and is not cleared', () => {
    let d = addStroke(emptyDrawing(FIRST), stroke('a'));
    const id = d.activeLayerId;
    const locked = setLayerLocked(d, id, true);
    expect(drawBlock(locked)).toBe('locked');
    expect(addStroke(locked, stroke('b'))).toBe(locked);
    expect(clearDrawing(locked)).toBe(locked);
    const hidden = setLayerVisible(d, id, false);
    expect(drawBlock(hidden)).toBe('hidden');
    expect(addStroke(hidden, stroke('b'))).toBe(hidden);
    d = clearDrawing(d);
    expect(strokeIds(d)).toEqual([[]]);
    expect(drawBlock(d)).toBeNull();
  });

  it('"clear layer" empties the active layer only', () => {
    let d = addStroke(emptyDrawing(FIRST), stroke('a'));
    d = addStroke(add(d, 'l2'), stroke('b'));
    expect(strokeIds(clearDrawing(d))).toEqual([['a'], []]);
  });

  it('layer changes go through undo and redo', () => {
    let h = startHistory(emptyDrawing(FIRST));
    h = commit(h, add(h.present, 'l2'));
    h = commit(h, setLayerOpacity(h.present, 'l2', 0.5));
    h = commit(h, setLayerLocked(h.present, 'l2', true));
    expect(activeLayer(h.present)).toMatchObject({ opacity: 0.5, locked: true });
    h = undo(undo(h));
    expect(activeLayer(h.present)).toMatchObject({ opacity: 1, locked: false });
    h = undo(h);
    expect(h.present.layers).toHaveLength(1);
    h = redo(h);
    expect(h.present.layers).toHaveLength(2);
  });
});

describe('layered drawing validation', () => {
  const d = add(addStroke(emptyDrawing(FIRST), stroke('a')), 'l2');

  it('accepts layered and legacy drawings and rejects broken layers', () => {
    expect(isDrawing(d)).toBe(true);
    expect(isLegacyDrawing({ width: 10, height: 10, strokes: [] })).toBe(true);
    expect(isAnyDrawing({ width: 10, height: 10, strokes: [] })).toBe(true);
    expect(isDrawing({ ...d, layers: [] })).toBe(false);
    expect(isDrawing({ ...d, activeLayerId: 'gone' })).toBe(false);
    expect(isDrawing({ ...d, layers: [d.layers[0], d.layers[0]] })).toBe(false);
    expect(isDrawing({ ...d, layers: [{ ...d.layers[0], opacity: 2 }, d.layers[1]] })).toBe(false);
    expect(isDrawing({ ...d, layers: [{ ...d.layers[0], locked: 'no' }, d.layers[1]] })).toBe(false);
    expect(isDrawing({ ...d, layers: Array.from({ length: 9 }, (_, i) => ({ ...d.layers[0], id: `x${i}` })) })).toBe(false);
    expect(isAnyDrawing({ ...d, strokes: [] })).toBe(true);
    expect(isLegacyDrawing({ ...d, strokes: [] })).toBe(false);
  });
});

describe('backup version 2 → 3', () => {
  const bundle = (drawing: unknown): ProjectBundle =>
    ({
      project: { id: 'p', name: 'Página', discipline: 'manga', createdAt: 1, updatedAt: 2 },
      sourceText: '',
      drawing,
      copilot: { dismissed: [], consecutiveDismissals: 0, silenced: false },
    }) as ProjectBundle;

  it('reads a version 2 file with an unlayered drawing as "Capa 1"', () => {
    const file = { ...createBackup([bundle({ width: 2100, height: 2970, strokes: [stroke('a')] })], new Date(0)), formatVersion: 2 };
    const parsed = parseBackup(JSON.stringify(file), FIRST);
    if (!parsed.ok) throw new Error(parsed.error);
    const drawing = parsed.backup.projects[0]!.drawing!;
    expect(names(drawing)).toEqual([FIRST]);
    expect(strokeIds(drawing)).toEqual([['a']]);
  });

  it('writes version 3 and reads its layers back unchanged', () => {
    let d = addStroke(emptyDrawing(FIRST), stroke('a'));
    d = setLayerOpacity(setLayerLocked(add(d, 'l2'), 'l2', true), 'l2', 0.3);
    const backup = createBackup([bundle(d)], new Date(0));
    expect(backup.formatVersion).toBe(3);
    const parsed = parseBackup(serializeBackup(backup), FIRST);
    expect(parsed.ok && parsed.backup.projects[0]!.drawing).toEqual(d);
  });
});
