import { describe, expect, it } from 'vitest';
import {
  addSnapshot,
  clock,
  END_HOLD_FRAMES,
  FPS,
  MAX_HOLD_FRAMES,
  pickVideoType,
  timelapseFrames,
  videoName,
  videoSize,
} from './recording';
import { emptyDrawing } from './types';

describe('snapshots', () => {
  it('keeps a drawing only when it changed', () => {
    const a = emptyDrawing('Capa 1');
    const b = { ...a };
    let list = addSnapshot([], a, 0);
    list = addSnapshot(list, a, 10);
    expect(list).toHaveLength(1);
    list = addSnapshot(list, b, 20);
    expect(list.map((s) => s.t)).toEqual([0, 20]);
  });
  it('thins a long list but keeps the first and last', () => {
    let list = addSnapshot([], emptyDrawing('x'), 0, 10);
    for (let i = 1; i <= 30; i++) list = addSnapshot(list, emptyDrawing('x'), i, 10);
    expect(list.length).toBeLessThanOrEqual(10);
    expect(list[0]!.t).toBe(0);
    expect(list[list.length - 1]!.t).toBe(30);
  });
});

describe('timelapse frames', () => {
  it('shows every change of a short session, briefly, then holds the end', () => {
    const f = timelapseFrames(10, 30);
    expect(f.length).toBe(10 * MAX_HOLD_FRAMES + END_HOLD_FRAMES);
    expect(new Set(f).size).toBe(10);
    expect(f[f.length - 1]).toBe(9);
  });
  it('fits a long session into the chosen length, in order, first to last', () => {
    const f = timelapseFrames(5000, 15);
    expect(f.length).toBe(15 * FPS + END_HOLD_FRAMES);
    expect(f[0]).toBe(0);
    expect(f[15 * FPS - 1]).toBe(4999);
    expect(f.every((v, i) => i === 0 || v >= f[i - 1]!)).toBe(true);
  });
  it('makes nothing from nothing', () => {
    expect(timelapseFrames(0, 30)).toEqual([]);
  });
});

describe('video format and size', () => {
  it('prefers MP4 and falls back to WebM', () => {
    expect(pickVideoType((t) => t === 'video/mp4' || t === 'video/webm')).toBe('video/mp4');
    expect(pickVideoType((t) => t.startsWith('video/webm'))).toBe('video/webm;codecs=vp9');
    expect(pickVideoType(() => false)).toBeNull();
  });
  it('keeps the page shape with even sides', () => {
    const s = videoSize({ width: 2100, height: 2970 });
    expect(s.height).toBe(1440);
    expect(s.width % 2).toBe(0);
    expect(s.width / s.height).toBeCloseTo(2100 / 2970, 2);
  });
  it('names the file by mode, date and format', () => {
    const at = new Date(2026, 11, 18, 21, 5);
    expect(videoName('timelapse', at, 'video/mp4')).toBe('perfect-pencil-timelapse-2026-12-18-2105.mp4');
    expect(videoName('realtime', at, 'video/webm;codecs=vp9')).toBe('perfect-pencil-tiempo-real-2026-12-18-2105.webm');
  });
  it('shows times as m:ss or h:mm:ss', () => {
    expect(clock(75)).toBe('1:15');
    expect(clock(3725)).toBe('1:02:05');
  });
});
