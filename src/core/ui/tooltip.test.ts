import { describe, expect, it } from 'vitest';
import { FIRST_PASS_DELAY_MS, onPass, placeTip, REPEAT_WINDOW_MS } from './tooltip';

describe('tool labels', () => {
  it('waits a moment on the first pass', () => {
    const d = onPass([], 1000);
    expect(d.delay).toBe(FIRST_PASS_DELAY_MS);
    expect(d.react).toBe(false);
    expect(d.passes).toEqual([1000]);
  });

  it('reacts at once when the person passes over the same icon again', () => {
    const first = onPass([], 1000);
    const again = onPass(first.passes, 3000);
    expect(again.delay).toBe(0);
    expect(again.react).toBe(true);
  });

  it('forgets passes that are too old', () => {
    const first = onPass([], 1000);
    const later = onPass(first.passes, 1000 + REPEAT_WINDOW_MS + 1);
    expect(later.react).toBe(false);
    expect(later.passes).toHaveLength(1);
  });

  it('puts the label above the icon, centred', () => {
    const p = placeTip({ left: 100, top: 300, width: 40, height: 40 }, { width: 80, height: 30 }, { width: 800, height: 600 });
    expect(p).toEqual({ left: 80, top: 262, side: 'above' });
  });

  it('puts the label below an icon at the top of the window', () => {
    const p = placeTip({ left: 100, top: 4, width: 40, height: 40 }, { width: 80, height: 30 }, { width: 800, height: 600 });
    expect(p.side).toBe('below');
    expect(p.top).toBe(52);
  });

  it('keeps the label inside the window at the edges', () => {
    const right = placeTip({ left: 780, top: 300, width: 20, height: 20 }, { width: 120, height: 30 }, { width: 800, height: 600 });
    expect(right.left).toBe(674);
    const left = placeTip({ left: 0, top: 300, width: 20, height: 20 }, { width: 120, height: 30 }, { width: 800, height: 600 });
    expect(left.left).toBe(6);
  });
});
