import { describe, expect, it } from 'vitest';
import { computeColumns, defaultPanelsOpen, isLayoutMode, type LayoutMode } from './layout';

const bothOpen = { left: true, right: true };

describe('computeColumns', () => {
  it.each<[LayoutMode, number]>([
    ['pcOnly', 55],
    ['pcWithScreenlessTablet', 75],
    ['tabletOnly', 94],
  ])('gives the canvas its mode share in %s', (mode, share) => {
    const cols = computeColumns(mode, bothOpen);
    expect(cols.canvasPercent).toBe(share);
  });

  it('splits the remaining space evenly between side panels', () => {
    const cols = computeColumns('pcOnly', bothOpen);
    expect(cols.left).toEqual({ kind: 'percent', value: 22.5 });
    expect(cols.right).toEqual({ kind: 'percent', value: 22.5 });
  });

  it('grows the canvas when a panel collapses on PC', () => {
    const cols = computeColumns('pcOnly', { left: false, right: true });
    expect(cols.left).toEqual({ kind: 'rail' });
    expect(cols.canvasPercent).toBe(77.5);
    expect(computeColumns('pcWithScreenlessTablet', { left: false, right: false }).canvasPercent).toBe(100);
  });

  it('keeps the tablet canvas fixed because panels are drawers', () => {
    expect(computeColumns('tabletOnly', { left: true, right: false }).canvasPercent).toBe(94);
  });
});

describe('defaultPanelsOpen', () => {
  it('opens panels on PC and closes drawers on tablet', () => {
    expect(defaultPanelsOpen('pcOnly')).toEqual(bothOpen);
    expect(defaultPanelsOpen('tabletOnly')).toEqual({ left: false, right: false });
  });
});

describe('isLayoutMode', () => {
  it('validates stored values', () => {
    expect(isLayoutMode('tabletOnly')).toBe(true);
    expect(isLayoutMode('dualScreen')).toBe(false);
    expect(isLayoutMode(null)).toBe(false);
  });
});
