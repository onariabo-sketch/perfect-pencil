import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { newId } from '../../core/id';
import { classifyTap, touchDraws } from '../../core/studio/gestures';
import type { LatencyMeter } from '../../core/studio/latency';
import { appendPoint, usesPressure } from '../../core/studio/stroke';
import type { Drawing, Stroke, StrokeTool } from '../../core/studio/types';
import { fitPage, pageVisible, pinch, toPage, wheel, zoomAt, type Vec, type View } from '../../core/studio/view';
import { t } from '../../i18n';
import { applyView, clipToPage, drawStroke, renderDrawing } from './render';
import styles from './Studio.module.css';

export interface Brush {
  tool: StrokeTool;
  color: string;
  size: number;
}

interface Props {
  drawing: Drawing;
  brush: Brush;
  onStroke: (stroke: Stroke) => void;
  onUndo: () => void;
  onRedo: () => void;
  meter: LatencyMeter;
  /** Increments to ask for "fit page". */
  fitRequest: number;
}

/** Minimum distance between stored samples, in screen px (converted to page units). */
const MIN_STEP_PX = 0.75;

interface Live {
  pointerId: number;
  stroke: Stroke;
  drawn: number;
  start: number;
  fromTouch: boolean;
}

interface Gesture {
  started: number;
  maxFingers: number;
  maxMove: number;
  last: [Vec, Vec] | null;
}

const point = (e: PointerEvent, rect: DOMRect): Vec => ({
  x: e.clientX - rect.left,
  y: e.clientY - rect.top,
});

/** The page canvas: pen, touch and mouse input, gestures, zoom and pan. */
export function DrawingCanvas({ drawing, brush, onStroke, onUndo, onRedo, meter, fitRequest }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const [view, setView] = useState<View | null>(null);
  const viewRef = useRef<View | null>(null);
  const size = useRef({ width: 0, height: 0, dpr: 1 });

  // Latest props for the native event handlers.
  const props = useRef({ drawing, brush, onStroke, onUndo, onRedo, meter });
  props.current = { drawing, brush, onStroke, onUndo, onRedo, meter };

  const live = useRef<Live | null>(null);
  const touches = useRef(new Map<number, { now: Vec; start: Vec }>());
  const gesture = useRef<Gesture | null>(null);
  const panning = useRef<{ pointerId: number; last: Vec } | null>(null);
  const penSeen = useRef(false);
  const pendingLatency = useRef<number[]>([]);
  const frame = useRef(0);
  /** Strokes already on the canvas, to skip a full repaint right after committing a live stroke. */
  const painted = useRef<{ drawing: Drawing | null; view: View | null }>({
    drawing: null,
    view: null,
  });
  /** The stroke this canvas just drew live and handed over; it is already on screen. */
  const handedOver = useRef<Stroke | null>(null);

  const repaint = () => {
    const ctx = ctxRef.current;
    const v = viewRef.current;
    if (!ctx || !v) return;
    renderDrawing(ctx, props.current.drawing, v, size.current.dpr, live.current?.stroke);
    painted.current = { drawing: props.current.drawing, view: v };
  };

  // Full repaints (zoom, pan, undo) run at most once per frame, right before it is painted.
  const repaintFrame = useRef(0);
  const scheduleRepaint = () => {
    if (repaintFrame.current) return;
    repaintFrame.current = requestAnimationFrame(() => {
      repaintFrame.current = 0;
      repaint();
    });
  };
  useEffect(() => () => cancelAnimationFrame(repaintFrame.current), []);

  const changeView = (next: View) => {
    viewRef.current = next;
    setView(next);
  };

  // Canvas size follows its box; device pixels for sharp lines.
  useLayoutEffect(() => {
    const el = host.current;
    const c = canvas.current;
    if (!el || !c) return;
    ctxRef.current = c.getContext('2d', { desynchronized: true }) ?? c.getContext('2d');
    const resize = () => {
      const rect = el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      size.current = { width: rect.width, height: rect.height, dpr };
      c.width = Math.round(rect.width * dpr);
      c.height = Math.round(rect.height * dpr);
      const v = viewRef.current;
      // First layout, or the page slid completely out of a smaller box: show it whole.
      if (!v || !pageVisible(v, props.current.drawing, rect)) changeView(fitPage(rect, props.current.drawing));
      else repaint();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (fitRequest > 0) changeView(fitPage(size.current, props.current.drawing));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitRequest]);

  // Repaint when the drawing (undo, load) or the view changes.
  useEffect(() => {
    const p = painted.current;
    // Skip the full repaint only for the live stroke just handed over (redo must repaint).
    const justCommitted =
      p.view === view &&
      p.drawing !== null &&
      handedOver.current !== null &&
      drawing.strokes[drawing.strokes.length - 1] === handedOver.current &&
      drawing.strokes.length === p.drawing.strokes.length + 1 &&
      drawing.strokes[drawing.strokes.length - 2] === p.drawing.strokes[p.drawing.strokes.length - 1];
    handedOver.current = null;
    if (justCommitted) {
      painted.current = { drawing, view };
      return;
    }
    scheduleRepaint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing, view]);

  // Native listeners: pointer events with coalesced samples, and a non-passive wheel.
  useEffect(() => {
    const el = host.current!;

    const measure = () => {
      frame.current = 0;
      const now = performance.now();
      for (const ts of pendingLatency.current) props.current.meter.add(now - ts);
      pendingLatency.current = [];
    };

    const paintLive = () => {
      const ctx = ctxRef.current;
      const l = live.current;
      const v = viewRef.current;
      if (!ctx || !l || !v) return;
      ctx.save();
      applyView(ctx, v, size.current.dpr);
      clipToPage(ctx, props.current.drawing);
      drawStroke(ctx, l.stroke, l.drawn);
      ctx.restore();
      l.drawn = l.stroke.points.length;
      if (!frame.current) frame.current = requestAnimationFrame(measure);
    };

    const addSamples = (e: PointerEvent) => {
      const l = live.current;
      const v = viewRef.current;
      if (!l || !v) return;
      const rect = el.getBoundingClientRect();
      const samples = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
      const step = MIN_STEP_PX / v.scale;
      for (const s of samples.length ? samples : [e]) {
        const page = toPage(v, point(s, rect));
        const p = l.stroke.pressure ? s.pressure : 1;
        appendPoint(l.stroke.points, { x: page.x, y: page.y, p, t: Math.round(s.timeStamp - l.start) }, step);
        pendingLatency.current.push(s.timeStamp);
      }
      paintLive();
    };

    const startStroke = (e: PointerEvent) => {
      const v = viewRef.current;
      if (!v) return;
      const { brush: b } = props.current;
      const page = toPage(v, point(e, el.getBoundingClientRect()));
      const pressure = usesPressure(e.pointerType);
      live.current = {
        pointerId: e.pointerId,
        start: e.timeStamp,
        drawn: 0,
        fromTouch: e.pointerType === 'touch',
        stroke: {
          id: newId(),
          tool: b.tool,
          color: b.color,
          size: b.size,
          pressure,
          points: [{ x: page.x, y: page.y, p: pressure ? e.pressure || 0.5 : 1, t: 0 }],
        },
      };
      pendingLatency.current.push(e.timeStamp);
      paintLive();
    };

    const endStroke = (commit: boolean) => {
      const l = live.current;
      live.current = null;
      if (!l) return;
      if (commit) {
        handedOver.current = l.stroke;
        props.current.onStroke(l.stroke);
      }
      else repaint();
    };

    const startGesture = () => {
      // A second finger turns a one-finger stroke into navigation.
      if (live.current?.fromTouch) endStroke(false);
      if (!gesture.current)
        gesture.current = {
          started: performance.now(),
          maxFingers: 0,
          maxMove: 0,
          last: null,
        };
      const g = gesture.current;
      g.maxFingers = Math.max(g.maxFingers, touches.current.size);
      const pts = [...touches.current.values()].map((tch) => tch.now);
      g.last = pts.length >= 2 ? [pts[0]!, pts[1]!] : null;
    };

    const onDown = (e: PointerEvent) => {
      // Buttons floating over the canvas are not drawing surface.
      if (e.target instanceof Element && e.target.closest('[data-canvas-ui]')) return;
      if (e.pointerType === 'pen') penSeen.current = true;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone (e.g. lifted before the handler ran).
      }
      const at = point(e, el.getBoundingClientRect());

      if (e.pointerType === 'touch') {
        touches.current.set(e.pointerId, { now: at, start: at });
        if (touches.current.size >= 2 || gesture.current) {
          startGesture();
          return;
        }
        if (touchDraws(penSeen.current) && !live.current) startStroke(e);
        else startGesture();
        return;
      }

      if (e.pointerType === 'mouse' && (e.button === 1 || (e.button === 0 && e.shiftKey && e.altKey))) {
        panning.current = { pointerId: e.pointerId, last: at };
        return;
      }
      if (e.button === 0 && !live.current) startStroke(e);
    };

    const onMove = (e: PointerEvent) => {
      if (live.current?.pointerId === e.pointerId) {
        addSamples(e);
        return;
      }
      const at = point(e, el.getBoundingClientRect());
      if (panning.current?.pointerId === e.pointerId) {
        const v = viewRef.current!;
        changeView({
          ...v,
          x: v.x + at.x - panning.current.last.x,
          y: v.y + at.y - panning.current.last.y,
        });
        panning.current.last = at;
        return;
      }
      const tch = touches.current.get(e.pointerId);
      if (!tch) return;
      tch.now = at;
      const g = gesture.current;
      if (!g) return;
      for (const other of touches.current.values()) {
        g.maxMove = Math.max(g.maxMove, Math.hypot(other.now.x - other.start.x, other.now.y - other.start.y));
      }
      const pts = [...touches.current.values()].map((x) => x.now);
      if (pts.length >= 2 && g.last && viewRef.current) {
        const next: [Vec, Vec] = [pts[0]!, pts[1]!];
        changeView(pinch(viewRef.current, g.last, next));
        g.last = next;
      }
    };

    const onUp = (e: PointerEvent) => {
      if (live.current?.pointerId === e.pointerId) {
        if (e.type === 'pointerup') addSamples(e);
        endStroke(e.type === 'pointerup');
      }
      if (panning.current?.pointerId === e.pointerId) panning.current = null;
      if (touches.current.delete(e.pointerId)) {
        const g = gesture.current;
        if (g) {
          const pts = [...touches.current.values()].map((x) => x.now);
          g.last = pts.length >= 2 ? [pts[0]!, pts[1]!] : null;
          if (touches.current.size === 0) {
            gesture.current = null;
            const action = classifyTap({
              maxFingers: g.maxFingers,
              duration: performance.now() - g.started,
              maxMove: g.maxMove,
            });
            if (action === 'undo') props.current.onUndo();
            if (action === 'redo') props.current.onRedo();
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = viewRef.current;
      if (!v) return;
      const rect = el.getBoundingClientRect();
      changeView(wheel(v, e, { x: e.clientX - rect.left, y: e.clientY - rect.top }));
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zoomButton = (factor: number) => {
    const v = viewRef.current;
    if (v)
      changeView(
        zoomAt(v, factor, {
          x: size.current.width / 2,
          y: size.current.height / 2,
        }),
      );
  };

  return (
    <div
      ref={host}
      className={`${styles.host} ${brush.tool === 'eraser' ? styles.eraserCursor : ''}`}
      role="application"
      aria-label={t.studio.canvasLabel}
    >
      {view && (
        <div
          className={styles.page}
          style={{
            left: view.x,
            top: view.y,
            width: drawing.width * view.scale,
            height: drawing.height * view.scale,
          }}
        />
      )}
      <canvas ref={canvas} className={styles.canvas} />
      <div className={styles.zoomControls} data-canvas-ui>
        <button
          type="button"
          onClick={() => zoomButton(1 / 1.25)}
          aria-label={t.studio.zoomOut}
          title={t.studio.zoomOut}
        >
          −
        </button>
        <span>{view ? `${Math.round(view.scale * 100)} %` : ''}</span>
        <button type="button" onClick={() => zoomButton(1.25)} aria-label={t.studio.zoomIn} title={t.studio.zoomIn}>
          +
        </button>
      </div>
    </div>
  );
}
