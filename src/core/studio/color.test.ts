import { describe, expect, it } from 'vitest';
import {
  MAX_RECENT,
  NUMBERED_PALETTE,
  hexToHsv,
  hsToWheel,
  hsvToHex,
  hsvToSpectrum,
  isHex,
  parseHex,
  pushRecent,
  spectrumToHsv,
  wheelToHs,
} from './color';

describe('colour conversions', () => {
  it('reads typed colours', () => {
    expect(parseHex('#ABC')).toBe('#aabbcc');
    expect(parseHex(' 2e86de ')).toBe('#2e86de');
    expect(parseHex('#12345')).toBeNull();
    expect(parseHex('rojo')).toBeNull();
  });

  it('round-trips hex through HSV', () => {
    for (const hex of [...NUMBERED_PALETTE, '#000000', '#ff0000', '#00ff00', '#0000ff', '#808080']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });

  it('knows the primaries', () => {
    expect(hexToHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv('#00ff00').h).toBeCloseTo(120);
    expect(hexToHsv('#0000ff').h).toBeCloseTo(240);
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#ff0000');
    expect(hsvToHex({ h: 60, s: 1, v: 0.5 })).toBe('#808000');
  });
});

describe('numbered palette', () => {
  it('has 24 distinct valid colours', () => {
    expect(NUMBERED_PALETTE).toHaveLength(24);
    expect(new Set(NUMBERED_PALETTE).size).toBe(24);
    expect(NUMBERED_PALETTE.every(isHex)).toBe(true);
  });
});

describe('colour wheel', () => {
  it('puts red at the top and goes clockwise', () => {
    expect(wheelToHs(0, -1)).toEqual({ h: 0, s: 1 });
    expect(wheelToHs(1, 0).h).toBeCloseTo(90);
    expect(wheelToHs(0, 1).h).toBeCloseTo(180);
    expect(wheelToHs(-1, 0).h).toBeCloseTo(270);
    expect(wheelToHs(0, 0)).toEqual({ h: 0, s: 0 });
    expect(wheelToHs(0, -3).s).toBe(1);
  });

  it('maps back to the same spot', () => {
    const { dx, dy } = hsToWheel(200, 0.4);
    const back = wheelToHs(dx, dy);
    expect(back.h).toBeCloseTo(200);
    expect(back.s).toBeCloseTo(0.4);
  });
});

describe('open spectrum', () => {
  it('runs from white through the colour to black', () => {
    expect(hsvToHex(spectrumToHsv(0.3, 0))).toBe('#ffffff');
    expect(spectrumToHsv(0, 0.5)).toEqual({ h: 0, s: 1, v: 1 });
    expect(hsvToHex(spectrumToHsv(0.7, 1))).toBe('#000000');
  });

  it('maps back to the same spot', () => {
    for (const [x, y] of [
      [0.25, 0.2],
      [0.6, 0.5],
      [0.9, 0.8],
    ] as const) {
      const p = hsvToSpectrum(spectrumToHsv(x, y));
      expect(p.x).toBeCloseTo(x);
      expect(p.y).toBeCloseTo(y);
    }
  });
});

describe('recent colours', () => {
  it('keeps the newest first without repeats', () => {
    let recent: string[] = [];
    for (let i = 0; i < 10; i++) recent = pushRecent(recent, NUMBERED_PALETTE[i]!);
    expect(recent).toHaveLength(MAX_RECENT);
    expect(recent[0]).toBe(NUMBERED_PALETTE[9]);
    expect(pushRecent(recent, NUMBERED_PALETTE[5]!)[0]).toBe(NUMBERED_PALETTE[5]);
    expect(pushRecent(recent, NUMBERED_PALETTE[5]!)).toHaveLength(MAX_RECENT);
  });
});
