/**
 * Measures «Boceto a muñeco» on test sketches of every style. Slow, so it
 * runs only with VITE_BENCH=1:  VITE_BENCH=1 npx vitest run sketchFit.bench
 */
import { describe, expect, it } from 'vitest';
import { benchCase, benchFavorite, BENCH_PAGE, jointError, type BenchStyle } from './sketchFit.fixtures';
import { findSketches, fitSketch } from './sketchFit';

const STYLES: BenchStyle[] = ['stick', 'wobbly', 'outline', 'shaded', 'foreshortened', 'erased', 'pitched', 'pair', 'loose'];
const ONLY = (import.meta.env.VITE_BENCH_STYLES as string | undefined)?.split(',');
const CASES = Number(import.meta.env.VITE_BENCH_CASES ?? 12);
/** A fit counts as good when its joints are, on average, within 8 % of the figure's height. */
const GOOD = 0.08;

describe.runIf(!!import.meta.env.VITE_BENCH)('sketch to mannequin, measured', () => {
  it('fits sketches of every style', () => {
    const fav = benchFavorite();
    const rows: string[] = [];
    for (const style of STYLES.filter((x) => !ONLY || ONLY.includes(x))) {
      const errs: number[] = [];
      let ms = 0;
      for (let i = 0; i < CASES; i++) {
        const c = benchCase(style, i + 1, fav);
        const t0 = performance.now();
        const sketches = findSketches(c.strokes, [fav], BENCH_PAGE).sort((a, b) => a.box.minX - b.box.minX);
        const fits = sketches.map((s) => fitSketch(s, 'fit', null, BENCH_PAGE, { pitch: c.truths[0]!.pitch }));
        ms += performance.now() - t0;
        // A sketch split wrong (or merged) fails outright.
        if (fits.length !== c.truths.length) for (const _ of c.truths) errs.push(1);
        else c.truths.forEach((t, k) => errs.push(jointError(fits[k]!, t)));
      }
      errs.sort((a, b) => a - b);
      const good = errs.filter((e) => e < GOOD).length;
      const close = errs.filter((e) => e < 0.05).length;
      const mean = errs.reduce((s, e) => s + e, 0) / errs.length;
      rows.push(
        `${style.padEnd(14)} <8% ${String(good).padStart(2)}/${errs.length}  <5% ${String(close).padStart(2)}  median ${(errs[errs.length >> 1]! * 100).toFixed(1)}%  mean ${(mean * 100).toFixed(1)}%  ${(ms / CASES).toFixed(0)} ms`,
      );
    }
    console.log(`\n${rows.join('\n')}`);
    expect(rows.length).toBeGreaterThan(0);
  }, 600_000);
});
