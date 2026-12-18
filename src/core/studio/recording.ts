/**
 * Canvas recorder (tarea 1.15): the pure parts. The page is recorded, not
 * the screen: zoom, panning and the tool handles never show in the video.
 *
 * - Real time: the page is filmed as it changes, live strokes included.
 * - Timelapse: every change of the drawing is kept as a snapshot (drawings
 *   are immutable and share their strokes, so a snapshot costs little) and
 *   the video is made from them when recording stops.
 */
import type { Drawing } from './types';

export type RecordMode = 'realtime' | 'timelapse';

/** Video frames per second for both modes. */
export const FPS = 30;
/** Lengths offered for a timelapse, in seconds. */
export const TIMELAPSE_LENGTHS = [15, 30, 60] as const;
export type TimelapseLength = (typeof TIMELAPSE_LENGTHS)[number];
/** A change never lasts longer than this many frames, so a short session doesn't crawl. */
export const MAX_HOLD_FRAMES = 4;
/** The finished page stays on screen at the end of a timelapse. */
export const END_HOLD_FRAMES = FPS * 2;
/** Snapshots kept at most; past it every other one is dropped (the video needs far fewer). */
export const MAX_SNAPSHOTS = 6000;
/** Longest side of the video, in pixels. */
export const VIDEO_LONG_SIDE = 1440;

export interface Snapshot {
  /** ms since recording began. */
  t: number;
  drawing: Drawing;
}

/** Adds a snapshot when the drawing changed; thins the list when it gets too long. */
export function addSnapshot(list: readonly Snapshot[], drawing: Drawing, t: number, max = MAX_SNAPSHOTS): Snapshot[] {
  if (list[list.length - 1]?.drawing === drawing) return list as Snapshot[];
  const next = [...list, { t, drawing }];
  if (next.length <= max) return next;
  // Keep the first and the last; drop every other one in between.
  return next.filter((_, i) => i === 0 || i === next.length - 1 || i % 2 === 0);
}

/**
 * Which snapshot each video frame shows: up to `seconds` of video, every
 * snapshot at least once when they fit (otherwise evenly spaced ones), each
 * held up to MAX_HOLD_FRAMES, then the last one held at the end.
 */
export function timelapseFrames(count: number, seconds: number, fps = FPS): number[] {
  if (count <= 0) return [];
  const budget = Math.max(1, Math.round(seconds * fps));
  const frames: number[] = [];
  if (count <= budget) {
    const hold = Math.max(1, Math.min(MAX_HOLD_FRAMES, Math.floor(budget / count)));
    for (let i = 0; i < count; i++) for (let k = 0; k < hold; k++) frames.push(i);
  } else {
    for (let f = 0; f < budget; f++) frames.push(Math.round((f * (count - 1)) / (budget - 1 || 1)));
  }
  for (let k = 0; k < END_HOLD_FRAMES; k++) frames.push(count - 1);
  return frames;
}

/** Video size for a page: the long side VIDEO_LONG_SIDE, both sides even (H.264 needs it). */
export function videoSize(page: { width: number; height: number }, longSide = VIDEO_LONG_SIDE): { width: number; height: number } {
  const scale = longSide / Math.max(page.width, page.height);
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return { width: even(page.width * scale), height: even(page.height * scale) };
}

/** Video formats to try, best first: MP4 (iPad, Safari, recent Chrome), then WebM. */
export const VIDEO_TYPES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
] as const;

/** The first format the browser can record, or null. */
export function pickVideoType(supported: (type: string) => boolean): string | null {
  return VIDEO_TYPES.find((type) => supported(type)) ?? null;
}

export const extensionFor = (type: string) => (type.startsWith('video/mp4') ? 'mp4' : 'webm');

/** File name like perfect-pencil-timelapse-2026-12-18-2130.mp4 (local time). */
export function videoName(mode: RecordMode, at: Date, type: string): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}`;
  return `perfect-pencil-${mode === 'timelapse' ? 'timelapse' : 'tiempo-real'}-${stamp}.${extensionFor(type)}`;
}

/** 75 → "1:15"; 3725 → "1:02:05". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
