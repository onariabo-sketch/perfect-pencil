import { layoutPanels, type ReadingDirection } from '../../core/studio/panels';
import { FPS, pickVideoType, timelapseFrames, videoSize, type Snapshot } from '../../core/studio/recording';
import type { Drawing, Stroke } from '../../core/studio/types';
import type { View } from '../../core/studio/view';
import { LayerStack, type PanelOverlay } from './render';

/** Bits per second asked of the encoder: sharp lines, files a few MB per minute. */
const BITRATE = 3_000_000;
/** Mostly-still pages are re-sent this often so the video keeps its timing. */
const KEEPALIVE_MS = 500;

type CaptureCanvas = HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream };

/** The format this browser can record, or null when it can't record video from a canvas. */
export function recordableType(): string | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null;
  const probe = document.createElement('canvas') as CaptureCanvas;
  if (typeof probe.captureStream !== 'function') return null;
  return pickVideoType((t) => (typeof MediaRecorder.isTypeSupported === 'function' ? MediaRecorder.isTypeSupported(t) : false));
}

/**
 * Paints the whole page, as it would print, on a canvas of its own and films
 * that canvas with MediaRecorder. The canvas sits in the page, invisible,
 * because some browsers only film canvases that are in the document.
 */
export class PageRecorder {
  private canvas: CaptureCanvas;
  private ctx: CanvasRenderingContext2D;
  private stack = new LayerStack();
  private scratch: CanvasRenderingContext2D;
  private view: View = { scale: 1, x: 0, y: 0 };
  private drawing: Drawing | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private keepalive = 0;
  private stopped = false;

  constructor(
    private type: string,
    private direction: ReadingDirection,
  ) {
    this.canvas = document.createElement('canvas');
    Object.assign(this.canvas.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: '2px',
      height: '2px',
      opacity: '0.01',
      pointerEvents: 'none',
      zIndex: '-1',
    });
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.scratch = document.createElement('canvas').getContext('2d')!;
  }

  private fit(d: Drawing) {
    const { width, height } = videoSize(d);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.scratch.canvas.width = width;
      this.scratch.canvas.height = height;
      this.stack.resize(width, height);
    }
    this.view = { scale: width / d.width, x: 0, y: 0 };
  }

  private overlay(d: Drawing): PanelOverlay | undefined {
    if (!d.layer0) return undefined;
    return {
      panels: layoutPanels(d.layer0, d, this.direction),
      editing: false,
      selected: null,
      cuts: [],
      labels: new Map<string, string>(),
      direction: this.direction,
      margin: d.layer0.margin,
    };
  }

  /** Puts the layers on white paper (a video has no transparency). */
  private present() {
    this.stack.compose(this.scratch);
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.scratch.canvas, 0, 0);
  }

  /** Paints a drawing (the page as it is now, or a snapshot). */
  paint(d: Drawing) {
    this.drawing = d;
    this.fit(d);
    this.stack.rebuild(d, this.view, 1, this.overlay(d));
    this.present();
  }

  /** Adds strokes still being drawn on top of the last painted drawing. */
  paintLive(strokes: readonly Stroke[]) {
    if (!this.drawing) return;
    this.stack.paintLive(this.drawing, this.view, 1, strokes, 0, true);
    this.present();
  }

  /** Starts filming the canvas. */
  start() {
    const stream = this.canvas.captureStream!(FPS);
    this.chunks = [];
    this.recorder = new MediaRecorder(stream, { mimeType: this.type, videoBitsPerSecond: BITRATE });
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.start(1000);
    // A canvas that doesn't change sends no frames; a tiny repaint keeps the clock going.
    this.keepalive = window.setInterval(() => {
      if (this.drawing) this.present();
    }, KEEPALIVE_MS);
  }

  /** Stops filming and hands back the video. */
  stop(): Promise<Blob> {
    window.clearInterval(this.keepalive);
    const rec = this.recorder;
    const blobType = this.type.split(';')[0];
    if (!rec || rec.state === 'inactive') return Promise.resolve(new Blob(this.chunks, { type: blobType }));
    return new Promise((resolve) => {
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop());
        resolve(new Blob(this.chunks, { type: blobType }));
      };
      rec.stop();
    });
  }

  /**
   * Films a timelapse from snapshots: each frame waits its turn on the clock,
   * so making the video takes as long as the video lasts. `onProgress` gets 0–1.
   */
  async timelapse(snapshots: readonly Snapshot[], seconds: number, onProgress: (share: number) => void): Promise<Blob> {
    const frames = timelapseFrames(snapshots.length, seconds);
    if (!frames.length) throw new Error('nothing to film');
    this.paint(snapshots[frames[0]!]!.drawing);
    this.start();
    const step = 1000 / FPS;
    const begin = performance.now();
    let shown = -1;
    for (let f = 0; f < frames.length && !this.stopped; f++) {
      const i = frames[f]!;
      if (i !== shown) {
        this.paint(snapshots[i]!.drawing);
        shown = i;
      } else this.present();
      if (f % 15 === 0) onProgress(f / frames.length);
      const wait = begin + (f + 1) * step - performance.now();
      await new Promise((r) => setTimeout(r, Math.max(0, wait)));
    }
    onProgress(1);
    return this.stop();
  }

  /** Stops a timelapse being made (the video so far is dropped by the caller). */
  cancel() {
    this.stopped = true;
  }

  dispose() {
    window.clearInterval(this.keepalive);
    this.stopped = true;
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stream.getTracks().forEach((t) => t.stop());
      this.recorder.stop();
    }
    this.canvas.remove();
  }
}
