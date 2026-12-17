import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { newId } from '../../core/id';
import { classifyTap, touchDraws } from '../../core/studio/gestures';
import type { LatencyMeter } from '../../core/studio/latency';
import {
  applyCut,
  cutsOf,
  emptyLayer0,
  layoutPanels,
  moveCutHandle,
  panelAt,
  recognizeCut,
  type Cut,
  type CutHandle,
  type Layer0,
  type ReadingDirection,
} from '../../core/studio/panels';
import { drawBlock, type DrawBlock } from '../../core/studio/layers';
import { catchUp, pull, STABILIZER_PX_PER_LEVEL } from '../../core/studio/stabilizer';
import { appendPoint, usesPressure } from '../../core/studio/stroke';
import type { BrushKind, Drawing, Stroke, StrokePoint, StrokeTool } from '../../core/studio/types';
import { fitPage, pageVisible, pinch, toPage, wheel, zoomAt, type Vec, type View } from '../../core/studio/view';
import { t } from '../../i18n';
import { applyView, clipStroke, drawStroke, HANDLE_RADIUS_PX, LayerStack, onlyAddedStroke, type PanelOverlay } from './render';
import styles from './Studio.module.css';

export interface Brush {
  tool: StrokeTool;
  /** Preset used by the brush tool (the eraser always erases with a round tip). */
  kind: BrushKind;
  color: string;
  size: number;
  /** 0 (off) to STABILIZER_MAX: how far the pointer may run ahead of the line to smooth it. */
  stabilizer: number;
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
  /** Capa Cero is active: strokes become panel cuts, taps select panels. */
  layer0Mode: boolean;
  direction: ReadingDirection;
  /** Scene label per panel id. */
  labels: Map<string, string>;
  selectedPanel: string | null;
  onSelectPanel: (id: string | null) => void;
  onLayer0: (layer: Layer0) => void;
  onCutRejected: (reason: 'shape' | 'panel') => void;
  /** A stroke was refused because the active layer is locked or hidden. */
  onBlocked: (reason: Exclude<DrawBlock, null>) => void;
}

/** Strokes shorter than this on screen are taps (select a panel in Capa Cero). */
const TAP_PX = 10;
/** Shortest cut accepted, in screen px. */
const MIN_CUT_PX = 40;
const CUT_COLOR = '#2e86de';

/** Minimum distance between stored samples, in screen px (converted to page units). */
const MIN_STEP_PX = 0.75;

interface Live {
  pointerId: number;
  stroke: Stroke;
  drawn: number;
  start: number;
  fromTouch: boolean;
  /** A Capa Cero cut being sketched (not part of the drawing). */
  cut: boolean;
  /** Stabilizer string length in page units (0 = off). */
  pullRadius: number;
  /** Last pointer position: with the stabilizer on, the line trails it. */
  pointer: StrokePoint;
}

interface HandleDrag {
  pointerId: number;
  cutId: string;
  handle: CutHandle;
  base: Layer0;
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
export function DrawingCanvas(all: Props) {
  const { drawing, brush, fitRequest, layer0Mode, direction, labels, selectedPanel } = all;
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const [view, setView] = useState<View | null>(null);
  const viewRef = useRef<View | null>(null);
  const size = useRef({ width: 0, height: 0, dpr: 1 });

  // A cut handle being dragged shows its result before it is committed.
  const [preview, setPreviewState] = useState<Layer0 | null>(null);
  const previewRef = useRef<Layer0 | null>(null);
  const setPreview = (next: Layer0 | null) => {
    previewRef.current = next;
    setPreviewState(next);
  };
  const layer = preview ?? drawing.layer0;
  const panels = useMemo(() => (layer ? layoutPanels(layer, drawing, direction) : []), [layer, drawing, direction]);
  const cuts = useMemo(() => (layer ? cutsOf(layer) : []), [layer]);
  const shown = useMemo(() => (preview ? { ...drawing, layer0: preview } : drawing), [preview, drawing]);
  const overlay = useMemo<PanelOverlay | undefined>(
    () =>
      layer || layer0Mode
        ? {
            panels,
            editing: layer0Mode,
            selected: selectedPanel,
            cuts,
            labels,
            direction,
            margin: layer?.margin ?? emptyLayer0('').margin,
          }
        : undefined,
    [layer, layer0Mode, panels, selectedPanel, cuts, labels, direction],
  );

  // Latest props for the native event handlers.
  const props = useRef({ ...all, drawing: shown, panels, cuts, overlay });
  props.current = { ...all, drawing: shown, panels, cuts, overlay };
  const committed = useRef(drawing);
  committed.current = drawing;

  const live = useRef<Live | null>(null);
  const touches = useRef(new Map<number, { now: Vec; start: Vec }>());
  const gesture = useRef<Gesture | null>(null);
  const panning = useRef<{ pointerId: number; last: Vec } | null>(null);
  const penSeen = useRef(false);
  const dragging = useRef<HandleDrag | null>(null);
  const pendingLatency = useRef<number[]>([]);
  const frame = useRef(0);
  /** Strokes already on the canvas, to skip a full repaint right after committing a live stroke. */
  const painted = useRef<{ drawing: Drawing | null; view: View | null }>({
    drawing: null,
    view: null,
  });
  /** The stroke this canvas just drew live and handed over; it is already on screen. */
  const handedOver = useRef<Stroke | null>(null);
  /** Off-screen images of the layers (below, active, above); created on first paint. */
  const stack = useRef<LayerStack | null>(null);
  /** A one-finger touch that hit a locked or hidden layer: warn on lift unless it became a gesture. */
  const blockedTouch = useRef<{ pointerId: number; reason: Exclude<DrawBlock, null> } | null>(null);

  const repaint = () => {
    const ctx = ctxRef.current;
    const v = viewRef.current;
    if (!ctx || !v) return;
    const l = live.current;
    const { drawing: d, overlay: o } = props.current;
    stack.current ??= new LayerStack();
    stack.current.rebuild(d, v, size.current.dpr, o, l && !l.cut ? l.stroke : undefined);
    stack.current.compose(ctx);
    if (l?.cut) {
      ctx.save();
      applyView(ctx, v, size.current.dpr);
      drawStroke(ctx, l.stroke);
      ctx.restore();
    }
    painted.current = { drawing: d, view: v };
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
  useEffect(
    () => () => {
      // Reset too: a remount (StrictMode, layout change) must be able to schedule again.
      cancelAnimationFrame(repaintFrame.current);
      repaintFrame.current = 0;
    },
    [],
  );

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
      stack.current ??= new LayerStack();
      stack.current.resize(c.width, c.height);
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

  // Repaint when the drawing (undo, load), the view or the panel overlay changes.
  const lastOverlay = useRef(overlay);
  useEffect(() => {
    const p = painted.current;
    const overlayChanged = lastOverlay.current !== overlay;
    lastOverlay.current = overlay;
    // Skip the full repaint only for the live stroke just handed over (redo must repaint).
    const justCommitted =
      !overlayChanged &&
      p.view === view &&
      p.drawing !== null &&
      shown === drawing &&
      handedOver.current !== null &&
      onlyAddedStroke(p.drawing, drawing, handedOver.current);
    handedOver.current = null;
    if (justCommitted) {
      painted.current = { drawing, view };
      return;
    }
    scheduleRepaint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, view, overlay]);

  // Native listeners: pointer events with coalesced samples, and a non-passive wheel.
  useEffect(() => {
    const el = host.current!;

    // Once per frame: stack the layer images with the live stroke, then log its latency.
    const measure = () => {
      frame.current = 0;
      const ctx = ctxRef.current;
      if (ctx && live.current && !live.current.cut) stack.current?.compose(ctx);
      const now = performance.now();
      for (const ts of pendingLatency.current) props.current.meter.add(now - ts);
      pendingLatency.current = [];
    };

    const paintLive = () => {
      const ctx = ctxRef.current;
      const l = live.current;
      const v = viewRef.current;
      if (!ctx || !l || !v) return;
      if (l.cut) {
        // Capa Cero sketch: straight on the visible canvas, above everything.
        ctx.save();
        applyView(ctx, v, size.current.dpr);
        clipStroke(ctx, props.current.drawing, l.stroke);
        drawStroke(ctx, l.stroke, l.drawn);
        ctx.restore();
      } else stack.current?.paintLive(props.current.drawing, v, size.current.dpr, l.stroke, l.drawn);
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
        const raw = { x: page.x, y: page.y, p, t: Math.round(s.timeStamp - l.start) };
        l.pointer = raw;
        const pts = l.stroke.points;
        const next = l.pullRadius > 0 ? pull(pts[pts.length - 1]!, raw, l.pullRadius) : raw;
        if (next) appendPoint(pts, next, step);
        pendingLatency.current.push(s.timeStamp);
      }
      paintLive();
    };

    const startStroke = (e: PointerEvent) => {
      const v = viewRef.current;
      if (!v) return;
      const { brush: b, layer0Mode: cut, panels: shapes, drawing: d } = props.current;
      // A locked or hidden layer takes no strokes (Capa Cero cuts are not on a layer).
      const blocked = cut ? null : drawBlock(d);
      if (blocked) {
        if (e.pointerType === 'touch') blockedTouch.current = { pointerId: e.pointerId, reason: blocked };
        else props.current.onBlocked(blocked);
        return;
      }
      const page = toPage(v, point(e, el.getBoundingClientRect()));
      const pressure = !cut && usesPressure(e.pointerType);
      const stroke: Stroke = cut
        ? {
            id: newId(),
            tool: 'brush',
            color: CUT_COLOR,
            size: 2.5 / v.scale,
            pressure: false,
            points: [{ x: page.x, y: page.y, p: 1, t: 0 }],
          }
        : {
            id: newId(),
            tool: b.tool,
            color: b.color,
            size: b.size,
            pressure,
            points: [{ x: page.x, y: page.y, p: pressure ? e.pressure || 0.5 : 1, t: 0 }],
            // Round is the default, so older and new round strokes look the same in files.
            ...(b.tool === 'brush' && b.kind !== 'round' ? { brush: b.kind } : {}),
          };
      // A stroke stays inside the panel it starts in.
      const panel = !cut && d.layer0 ? panelAt(shapes, page) : undefined;
      if (panel) stroke.panelId = panel.id;
      live.current = {
        pointerId: e.pointerId,
        start: e.timeStamp,
        drawn: 0,
        fromTouch: e.pointerType === 'touch',
        cut,
        stroke,
        pullRadius: cut ? 0 : (b.stabilizer * STABILIZER_PX_PER_LEVEL) / v.scale,
        pointer: stroke.points[0]!,
      };
      pendingLatency.current.push(e.timeStamp);
      paintLive();
    };

    const finishCut = (l: Live) => {
      const v = viewRef.current;
      const p = props.current;
      if (!v) return;
      const pts = l.stroke.points.map(({ x, y }) => ({ x, y }));
      let length = 0;
      for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
      if (length * v.scale < TAP_PX) {
        p.onSelectPanel(panelAt(p.panels, pts[0]!)?.id ?? null);
        return;
      }
      const r = recognizeCut(pts, MIN_CUT_PX / v.scale);
      if (!r.ok) {
        if (r.reason === 'shape') p.onCutRejected('shape');
        return;
      }
      const cut: Cut =
        r.kind === 'line'
          ? { id: newId(), kind: 'line', a: r.a, b: r.b }
          : { id: newId(), kind: 'arc', a: r.a, m: r.m, b: r.b };
      const d = committed.current;
      const next = applyCut(d.layer0 ?? emptyLayer0(newId()), d, cut, pts, newId);
      if (!next) {
        p.onCutRejected('panel');
        return;
      }
      p.onSelectPanel(null);
      p.onLayer0(next);
    };

    const endStroke = (commit: boolean) => {
      const l = live.current;
      // With the stabilizer on, the line catches up with where the pen was lifted.
      if (l && commit && !l.cut && l.pullRadius > 0 && viewRef.current) {
        const pts = l.stroke.points;
        const step = MIN_STEP_PX / viewRef.current.scale;
        for (const q of catchUp(pts[pts.length - 1]!, l.pointer, step)) appendPoint(pts, q, step);
        paintLive();
      }
      live.current = null;
      if (!l) return;
      if (l.cut) {
        if (commit) finishCut(l);
        scheduleRepaint();
        return;
      }
      if (commit) {
        const v = viewRef.current;
        const ctx = ctxRef.current;
        if (v && ctx && stack.current) {
          stack.current.commitLive(props.current.drawing, v, size.current.dpr, l.stroke);
          stack.current.compose(ctx);
        }
        handedOver.current = l.stroke;
        props.current.onStroke(l.stroke);
      }
      else repaint();
    };

    const startGesture = () => {
      blockedTouch.current = null;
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

      // Capa Cero: grabbing a cut handle drags it instead of drawing.
      const v = viewRef.current;
      const base = props.current.drawing.layer0;
      const drawsHere = e.pointerType !== 'touch' || (touches.current.size === 0 && touchDraws(penSeen.current));
      if (props.current.layer0Mode && base && v && drawsHere && (e.pointerType !== 'mouse' || e.button === 0)) {
        const reach = (e.pointerType === 'touch' ? 22 : HANDLE_RADIUS_PX + 5) / v.scale;
        const page = toPage(v, at);
        for (const c of props.current.cuts) {
          const handles: [CutHandle, Vec][] = c.kind === 'arc' ? [['a', c.a], ['m', c.m], ['b', c.b]] : [['a', c.a], ['b', c.b]];
          const hit = handles.find(([, h]) => Math.hypot(h.x - page.x, h.y - page.y) <= reach);
          if (hit) {
            dragging.current = { pointerId: e.pointerId, cutId: c.id, handle: hit[0], base };
            return;
          }
        }
      }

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
      const drag = dragging.current;
      if (drag?.pointerId === e.pointerId && viewRef.current) {
        setPreview(moveCutHandle(drag.base, drag.cutId, drag.handle, toPage(viewRef.current, at)));
        return;
      }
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
      const drag = dragging.current;
      if (drag?.pointerId === e.pointerId) {
        dragging.current = null;
        const moved = previewRef.current;
        setPreview(null);
        if (moved && e.type === 'pointerup') props.current.onLayer0(moved);
        return;
      }
      if (live.current?.pointerId === e.pointerId) {
        if (e.type === 'pointerup') addSamples(e);
        endStroke(e.type === 'pointerup');
      }
      if (panning.current?.pointerId === e.pointerId) panning.current = null;
      const warn = blockedTouch.current;
      if (warn?.pointerId === e.pointerId) {
        blockedTouch.current = null;
        if (e.type === 'pointerup') props.current.onBlocked(warn.reason);
      }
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
      frame.current = 0;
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
      className={`${styles.host} ${layer0Mode ? styles.cutCursor : drawBlock(drawing) ? styles.blockedCursor : brush.tool === 'eraser' ? styles.eraserCursor : ''}`}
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
