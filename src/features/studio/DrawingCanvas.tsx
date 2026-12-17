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
import { activeLayer, drawBlock, withActiveStrokes, type DrawBlock } from '../../core/studio/layers';
import {
  deleteSelection,
  duplicateSelection,
  pushStrokes,
  selectionBounds,
  strokesInLasso,
  transformMatrix,
  transformSelection,
  type Matrix,
} from '../../core/studio/edit';
import { mirrorStroke, shapePoints, type ShapeKind } from '../../core/studio/shapes';
import type { Bounds } from '../../core/studio/stroke';
import { catchUp, pull, STABILIZER_PX_PER_LEVEL } from '../../core/studio/stabilizer';
import { appendPoint, usesPressure } from '../../core/studio/stroke';
import { MIN_OPACITY, type BrushKind, type Drawing, type Stroke, type StrokePoint, type StrokeTool } from '../../core/studio/types';
import { fitPage, pageVisible, pinch, toPage, wheel, zoomAt, type Vec, type View } from '../../core/studio/view';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { pagePerspective, perspectiveLayer, snapToPerspective } from '../../core/studio/perspective';
import { applyView, clipStroke, drawStroke, HANDLE_RADIUS_PX, LayerStack, onlyAddedStroke, type PanelOverlay } from './render';
import styles from './Studio.module.css';

/**
 * What a press on the page does: draw (brush, eraser), draw a shape, select
 * and transform strokes, push strokes around (warp), or pick a colour.
 */
export type CanvasTool = StrokeTool | ShapeKind | 'select' | 'warp' | 'picker';

const SHAPES: readonly string[] = ['line', 'rect', 'ellipse'];
export const isShape = (tool: CanvasTool): tool is ShapeKind => SHAPES.includes(tool);

export interface Brush {
  tool: CanvasTool;
  /** Preset used by the brush tool (the eraser always erases with a round tip). */
  kind: BrushKind;
  color: string;
  /** Colour opacity, MIN_OPACITY to 1 (the eraser ignores it). */
  opacity: number;
  size: number;
  /** 0 (off) to STABILIZER_MAX: how far the pointer may run ahead of the line to smooth it. */
  stabilizer: number;
  /** Mirror every stroke across the page's vertical centre line. */
  symmetry: boolean;
  /** The Line tool follows the page's perspective (from the «Perspectiva» layer). */
  perspectiveSnap: boolean;
}

interface Props {
  drawing: Drawing;
  brush: Brush;
  /** One stroke, or a stroke and its mirror image: one undo step. */
  onStrokes: (strokes: Stroke[]) => void;
  /** Any other undoable change to the drawing (move, warp, delete a selection…). */
  onEdit: (change: (d: Drawing) => Drawing) => void;
  /** The colour picker (or Alt + click) picked a colour from the page. */
  onPickColor: (color: string) => void;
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
  /** Symmetry: the mirror image, drawn along. */
  mirror: Stroke | null;
  /** Shape tool: the stroke is rebuilt from `origin` to the pointer on every move. */
  shape: ShapeKind | null;
  origin: Vec;
}

/** A selection, move/scale/rotate or warp gesture in progress. */
type EditDrag =
  | { kind: 'lasso'; pointerId: number; points: Vec[] }
  | {
      kind: 'move' | 'scale' | 'rotate';
      pointerId: number;
      start: Vec;
      base: Drawing;
      ids: ReadonlySet<string>;
      /** Fixed point: the opposite corner when scaling, the centre when rotating. */
      anchor: Vec;
      matrix: Matrix;
    }
  | { kind: 'warp'; pointerId: number; last: Vec; base: Drawing; strokes: Stroke[] };

/** Selection handle size and rotate-handle distance, in screen px. */
const SEL_HANDLE_PX = 7;
const ROTATE_GAP_PX = 28;
const SEL_COLOR = '#2e86de';

/** Warp reach: twice the brush size, never smaller than this on screen. */
const MIN_WARP_PX = 24;
const warpRadius = (size: number, scale: number) => Math.max(size * 2, MIN_WARP_PX / scale);

/** Corners of a box: top-left, top-right, bottom-right, bottom-left. */
const corners = (b: Bounds): [number, number][] => [
  [b.minX, b.minY],
  [b.maxX, b.minY],
  [b.maxX, b.maxY],
  [b.minX, b.maxY],
];

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');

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
  // A selection being moved, or strokes being warped, show their result before it is committed.
  const [editPreview, setEditPreviewState] = useState<Drawing | null>(null);
  const setEditPreview = (next: Drawing | null) => setEditPreviewState(next);
  const [selection, setSelectionState] = useState<ReadonlySet<string> | null>(null);
  const selectionRef = useRef<ReadonlySet<string> | null>(null);
  const setSelection = (next: ReadonlySet<string> | null) => {
    selectionRef.current = next;
    setSelectionState(next);
  };
  const layer = preview ?? drawing.layer0;
  const panels = useMemo(() => (layer ? layoutPanels(layer, drawing, direction) : []), [layer, drawing, direction]);
  const cuts = useMemo(() => (layer ? cutsOf(layer) : []), [layer]);
  const shown = useMemo(
    () => editPreview ?? (preview ? { ...drawing, layer0: preview } : drawing),
    [editPreview, preview, drawing],
  );
  const selBounds = useMemo(() => (selection ? selectionBounds(shown, selection) : null), [selection, shown]);
  const selBoundsRef = useRef<Bounds | null>(null);
  selBoundsRef.current = selBounds;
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
  // The page's perspective, for the Line tool; read again only when the perspective layer changes.
  const perspectiveStrokes = perspectiveLayer(drawing)?.strokes;
  const perspective = useMemo(
    () => (perspectiveStrokes ? pagePerspective(drawing) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [perspectiveStrokes, drawing.width, drawing.height],
  );
  const props = useRef({ ...all, drawing: shown, panels, cuts, overlay, perspective });
  props.current = { ...all, drawing: shown, panels, cuts, overlay, perspective };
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
    stack.current.rebuild(d, v, size.current.dpr, o, l && !l.cut ? liveStrokes(l) : [], !!l?.shape);
    stack.current.compose(ctx);
    drawUi(ctx, v);
    if (l?.cut) {
      ctx.save();
      applyView(ctx, v, size.current.dpr);
      drawStroke(ctx, l.stroke);
      ctx.restore();
    }
    painted.current = { drawing: d, view: v };
  };

  /** Strokes a live gesture is drawing: the stroke, and its mirror image with symmetry on. */
  const liveStrokes = (l: Live) => (l.mirror ? [l.stroke, l.mirror] : [l.stroke]);

  const editDrag = useRef<EditDrag | null>(null);
  /** Pointer over the page (warp circle), in page units. */
  const hover = useRef<Vec | null>(null);

  /** Guides drawn over the page: lasso, selection box, warp reach, symmetry line. */
  const drawUi = (ctx: CanvasRenderingContext2D, v: View) => {
    const { brush: b, drawing: d, layer0Mode: cutting } = props.current;
    const px = 1 / v.scale;
    ctx.save();
    applyView(ctx, v, size.current.dpr);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = SEL_COLOR;
    ctx.lineWidth = 1.5 * px;
    if (b.symmetry && !cutting && (b.tool === 'brush' || b.tool === 'eraser' || isShape(b.tool))) {
      ctx.setLineDash([10 * px, 8 * px]);
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(d.width / 2, 0);
      ctx.lineTo(d.width / 2, d.height);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const drag = editDrag.current;
    if (drag?.kind === 'lasso' && drag.points.length > 1) {
      ctx.setLineDash([6 * px, 5 * px]);
      ctx.beginPath();
      ctx.moveTo(drag.points[0]!.x, drag.points[0]!.y);
      for (const p of drag.points.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(46, 134, 222, 0.08)';
      ctx.fill();
      ctx.stroke();
    }
    const box = selBoundsRef.current;
    if (box && b.tool === 'select' && drag?.kind !== 'lasso') {
      ctx.setLineDash([6 * px, 5 * px]);
      ctx.strokeRect(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY);
      ctx.setLineDash([]);
      const cx = (box.minX + box.maxX) / 2;
      ctx.beginPath();
      ctx.moveTo(cx, box.minY);
      ctx.lineTo(cx, box.minY - ROTATE_GAP_PX * px);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      const hs = SEL_HANDLE_PX * px;
      for (const [x, y] of corners(box)) {
        ctx.fillRect(x - hs, y - hs, 2 * hs, 2 * hs);
        ctx.strokeRect(x - hs, y - hs, 2 * hs, 2 * hs);
      }
      ctx.beginPath();
      ctx.arc(cx, box.minY - ROTATE_GAP_PX * px, hs, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const h = hover.current;
    if (h && b.tool === 'warp' && !cutting) {
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(h.x, h.y, warpRadius(b.size, v.scale), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  /** Restacks the layer images and redraws the guides (cheap: no layer is repainted). */
  const uiFrame = useRef(0);
  const refreshUi = () => {
    if (uiFrame.current) return;
    uiFrame.current = requestAnimationFrame(() => {
      uiFrame.current = 0;
      const ctx = ctxRef.current;
      const v = viewRef.current;
      if (!ctx || !v || !stack.current) return;
      stack.current.compose(ctx);
      drawUi(ctx, v);
    });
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
    if (brush.tool !== 'select' && selectionRef.current) setSelection(null);
    refreshUi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brush.tool, brush.symmetry, brush.size]);
  useEffect(() => {
    setSelection(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing.activeLayerId]);
  // The selection box follows the selection.
  useEffect(() => {
    refreshUi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selBounds]);
  // A selection whose strokes are gone (undo, delete) ends.
  useEffect(() => {
    if (selection && !selBounds && !editDrag.current) setSelection(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, selBounds]);

  // Delete removes the selection, Escape lets it go.
  useEffect(() => {
    if (!selection) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeSelection();
      } else if (e.key === 'Escape') setSelection(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection]);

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

  /** Selection actions (the floating bar and the Delete key). */
  const boxCentre = (b: Bounds): Vec => ({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 });
  const removeSelection = () => {
    const ids = selectionRef.current;
    if (!ids) return;
    props.current.onEdit((d) => deleteSelection(d, ids));
    setSelection(null);
  };
  const flipSelection = (horizontal: boolean) => {
    const ids = selectionRef.current;
    const b = selBoundsRef.current;
    if (!ids || !b) return;
    const m = transformMatrix(boxCentre(b), 0, 0, horizontal ? -1 : 1, horizontal ? 1 : -1, 0);
    props.current.onEdit((d) => transformSelection(d, ids, m));
  };
  const duplicate = () => {
    const ids = selectionRef.current;
    const v = viewRef.current;
    if (!ids || !v) return;
    const shift = 24 / v.scale;
    const base = committed.current;
    const r = duplicateSelection(base, ids, shift, shift, newId);
    if (r.ids.length === 0) return;
    props.current.onEdit(() => r.drawing);
    setSelection(new Set(r.ids));
  };

  // Native listeners: pointer events with coalesced samples, and a non-passive wheel.
  useEffect(() => {
    const el = host.current!;

    // Once per frame: stack the layer images with the live stroke, then log its latency.
    const measure = () => {
      frame.current = 0;
      const ctx = ctxRef.current;
      if (ctx && live.current && !live.current.cut && viewRef.current) {
        stack.current?.compose(ctx);
        drawUi(ctx, viewRef.current);
      }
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
      } else if (stack.current?.fullRepaint) {
        // The active layer is in a clipping group: repaint the page with the live stroke.
        repaint();
      } else stack.current?.paintLive(props.current.drawing, v, size.current.dpr, liveStrokes(l), l.drawn, !!l.shape);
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
      if (l.shape) {
        const page = toPage(v, point(e, rect));
        const persp = l.shape === 'line' && props.current.brush.perspectiveSnap ? props.current.perspective : null;
        l.stroke.points = persp
          ? shapePoints('line', l.origin, snapToPerspective(persp, l.origin, page), false, step * 3)
          : shapePoints(l.shape, l.origin, page, e.shiftKey, step * 3);
        if (l.mirror) l.mirror.points = mirrorStroke(l.stroke, props.current.drawing.width / 2, l.mirror.id).points;
        pendingLatency.current.push(e.timeStamp);
        paintLive();
        return;
      }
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
      if (l.mirror) l.mirror.points = mirrorStroke(l.stroke, props.current.drawing.width / 2, l.mirror.id).points;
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
      const shape = !cut && isShape(b.tool) ? b.tool : null;
      const pressure = !cut && !shape && usesPressure(e.pointerType);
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
            tool: b.tool === 'eraser' ? 'eraser' : 'brush',
            color: b.color,
            size: b.size,
            pressure,
            points: [{ x: page.x, y: page.y, p: pressure ? e.pressure || 0.5 : 1, t: 0 }],
            // Round is the default, so older and new round strokes look the same in files.
            ...(b.tool !== 'eraser' && b.kind !== 'round' ? { brush: b.kind } : {}),
            // Solid is the default, so solid strokes are stored as before.
            ...(b.tool !== 'eraser' && b.opacity < 1 ? { opacity: Math.max(MIN_OPACITY, Math.round(b.opacity * 100) / 100) } : {}),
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
        pullRadius: cut || shape ? 0 : (b.stabilizer * STABILIZER_PX_PER_LEVEL) / v.scale,
        pointer: stroke.points[0]!,
        mirror: null,
        shape,
        origin: page,
      };
      if (!cut && b.symmetry) {
        const mirror = mirrorStroke(stroke, d.width / 2, newId());
        const mpanel = d.layer0 ? panelAt(shapes, mirror.points[0]!) : undefined;
        if (mpanel) mirror.panelId = mpanel.id;
        else delete mirror.panelId;
        live.current.mirror = mirror;
      }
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
        if (l.mirror) l.mirror.points = mirrorStroke(l.stroke, props.current.drawing.width / 2, l.mirror.id).points;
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
        const strokes = liveStrokes(l);
        // A shape made by a tap has no size: drop it.
        if (l.shape && l.stroke.points.length < 2) {
          repaint();
          return;
        }
        if (v && ctx && stack.current && !stack.current.fullRepaint) {
          stack.current.commitLive(props.current.drawing, v, size.current.dpr, strokes);
          stack.current.compose(ctx);
          drawUi(ctx, v);
        }
        // Only a single stroke can skip the full repaint after it lands.
        handedOver.current = strokes.length === 1 ? l.stroke : null;
        props.current.onStrokes(strokes);
      }
      else repaint();
    };

    const startGesture = () => {
      blockedTouch.current = null;
      // A second finger turns a one-finger stroke into navigation.
      if (live.current?.fromTouch) endStroke(false);
      if (editDrag.current) {
        editDrag.current = null;
        setEditPreview(null);
        refreshUi();
      }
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

    /** Colour of the page under a screen point, mixed over the white paper. */
    const pickColor = (at: Vec) => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const dpr = size.current.dpr;
      const [r, g, b, a] = ctx.getImageData(Math.round(at.x * dpr), Math.round(at.y * dpr), 1, 1).data;
      const k = (a ?? 0) / 255;
      const mix = (c: number | undefined) => (c ?? 0) * k + 255 * (1 - k);
      props.current.onPickColor(`#${hex2(mix(r))}${hex2(mix(g))}${hex2(mix(b))}`);
    };

    /** Which part of the selection box (if any) a screen point grabs. */
    const grabSelection = (at: Vec): 'move' | 'rotate' | { corner: number } | null => {
      const b = selBoundsRef.current;
      const v = viewRef.current;
      if (!b || !v || !selectionRef.current) return null;
      const reach = (SEL_HANDLE_PX + 6) / v.scale;
      const p = toPage(v, at);
      const cx = (b.minX + b.maxX) / 2;
      if (Math.hypot(p.x - cx, p.y - (b.minY - ROTATE_GAP_PX / v.scale)) <= reach) return 'rotate';
      const c = corners(b).findIndex(([x, y]) => Math.abs(p.x - x) <= reach && Math.abs(p.y - y) <= reach);
      if (c >= 0) return { corner: c };
      if (p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY) return 'move';
      return null;
    };

    /** Starts what the current tool does on a press (outside Capa Cero). */
    const startTool = (e: PointerEvent) => {
      const v = viewRef.current;
      const { brush: b, layer0Mode: cutting, drawing: d } = props.current;
      if (!v || cutting) return startStroke(e);
      const at = point(e, el.getBoundingClientRect());
      if (b.tool === 'picker' || (e.altKey && b.tool !== 'select' && b.tool !== 'warp')) return pickColor(at);
      if (b.tool !== 'select' && b.tool !== 'warp') return startStroke(e);
      const blocked = drawBlock(d);
      if (blocked) {
        props.current.onBlocked(blocked);
        return;
      }
      const page = toPage(v, at);
      if (b.tool === 'warp') {
        editDrag.current = { kind: 'warp', pointerId: e.pointerId, last: page, base: d, strokes: activeLayer(d).strokes };
        return;
      }
      const grab = grabSelection(at);
      const box = selBoundsRef.current;
      const ids = selectionRef.current;
      if (grab && box && ids) {
        const kind = grab === 'move' ? 'move' : grab === 'rotate' ? 'rotate' : 'scale';
        const anchor =
          typeof grab === 'object'
            ? (() => {
                const [x, y] = corners(box)[(grab.corner + 2) % 4]!;
                return { x, y };
              })()
            : boxCentre(box);
        editDrag.current = { kind, pointerId: e.pointerId, start: page, base: d, ids, anchor, matrix: [1, 0, 0, 1, 0, 0] };
        return;
      }
      setSelection(null);
      editDrag.current = { kind: 'lasso', pointerId: e.pointerId, points: [page] };
      refreshUi();
    };

    /** Follows an edit gesture; returns false when the pointer isn't one. */
    const moveEdit = (e: PointerEvent): boolean => {
      const drag = editDrag.current;
      const v = viewRef.current;
      if (!drag || drag.pointerId !== e.pointerId || !v) return false;
      const page = toPage(v, point(e, el.getBoundingClientRect()));
      if (drag.kind === 'lasso') {
        const last = drag.points[drag.points.length - 1]!;
        if (Math.hypot(page.x - last.x, page.y - last.y) * v.scale >= 3) drag.points.push(page);
        refreshUi();
        return true;
      }
      if (drag.kind === 'warp') {
        const delta = { x: page.x - drag.last.x, y: page.y - drag.last.y };
        drag.strokes = pushStrokes(drag.strokes, drag.last, delta, warpRadius(props.current.brush.size, v.scale));
        drag.last = page;
        hover.current = page;
        setEditPreview(withActiveStrokes(drag.base, drag.strokes));
        return true;
      }
      if (drag.kind === 'move') {
        drag.matrix = transformMatrix(drag.anchor, page.x - drag.start.x, page.y - drag.start.y, 1, 1, 0);
      } else if (drag.kind === 'scale') {
        const sx = drag.start.x - drag.anchor.x;
        const sy = drag.start.y - drag.anchor.y;
        const k = ((page.x - drag.anchor.x) * sx + (page.y - drag.anchor.y) * sy) / (sx * sx + sy * sy || 1);
        const kk = Math.max(0.05, k);
        drag.matrix = transformMatrix(drag.anchor, 0, 0, kk, kk, 0);
      } else {
        let ang =
          Math.atan2(page.y - drag.anchor.y, page.x - drag.anchor.x) -
          Math.atan2(drag.start.y - drag.anchor.y, drag.start.x - drag.anchor.x);
        // Shift: 15° steps.
        if (e.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
        drag.matrix = transformMatrix(drag.anchor, 0, 0, 1, 1, ang);
      }
      setEditPreview(transformSelection(drag.base, drag.ids, drag.matrix));
      return true;
    };

    /** Ends an edit gesture (commits it unless the pointer was cancelled); false when it isn't one. */
    const endEdit = (e: PointerEvent): boolean => {
      const drag = editDrag.current;
      if (!drag || drag.pointerId !== e.pointerId) return false;
      editDrag.current = null;
      const ok = e.type === 'pointerup';
      if (drag.kind === 'lasso') {
        const ids = ok ? strokesInLasso(committed.current, drag.points) : [];
        setSelection(ids.length ? new Set(ids) : null);
        refreshUi();
        return true;
      }
      setEditPreview(null);
      if (!ok) return true;
      if (drag.kind === 'warp') {
        const strokes = drag.strokes;
        if (strokes !== activeLayer(drag.base).strokes) props.current.onEdit((d) => withActiveStrokes(d, strokes));
      } else {
        const { ids, matrix } = drag;
        props.current.onEdit((d) => transformSelection(d, ids, matrix));
      }
      return true;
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
        if (touchDraws(penSeen.current) && !live.current) startTool(e);
        else startGesture();
        return;
      }

      if (e.pointerType === 'mouse' && (e.button === 1 || (e.button === 0 && e.shiftKey && e.altKey))) {
        panning.current = { pointerId: e.pointerId, last: at };
        return;
      }
      if (e.button === 0 && !live.current && !editDrag.current) startTool(e);
    };

    const onMove = (e: PointerEvent) => {
      if (live.current?.pointerId === e.pointerId) {
        addSamples(e);
        return;
      }
      if (moveEdit(e)) return;
      if (props.current.brush.tool === 'warp' && e.pointerType !== 'touch' && viewRef.current) {
        hover.current = toPage(viewRef.current, point(e, el.getBoundingClientRect()));
        refreshUi();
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
      if (endEdit(e)) return;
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
      className={`${styles.host} ${layer0Mode ? styles.cutCursor : drawBlock(drawing) ? styles.blockedCursor : brush.tool === 'eraser' ? styles.eraserCursor : brush.tool !== 'brush' ? styles.cutCursor : ''}`}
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
      {view && selection && selBounds && !editPreview && (
        <div
          className={styles.selectionBar}
          role="toolbar"
          aria-label={t.studio.selection.label}
          data-canvas-ui
          style={{
            left: Math.max(8, view.x + selBounds.minX * view.scale),
            top: Math.max(8, view.y + selBounds.minY * view.scale - ROTATE_GAP_PX - 52),
          }}
        >
          <span>{fill(t.studio.selection.count, { n: String(selection.size) })}</span>
          <button type="button" onClick={() => flipSelection(true)} title={t.studio.selection.flipH} aria-label={t.studio.selection.flipH}>
            ⇋
          </button>
          <button type="button" onClick={() => flipSelection(false)} title={t.studio.selection.flipV} aria-label={t.studio.selection.flipV}>
            ⇵
          </button>
          <button type="button" onClick={duplicate}>
            {t.studio.selection.duplicate}
          </button>
          <button type="button" onClick={removeSelection}>
            {t.studio.selection.remove}
          </button>
          <button type="button" onClick={() => setSelection(null)}>
            {t.studio.selection.done}
          </button>
        </div>
      )}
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
