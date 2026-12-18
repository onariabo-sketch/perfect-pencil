import { useEffect, useMemo, useState } from 'react';
import type { LayoutMode } from '../../core/layout';
import type { NarrativeScene } from '../../core/narrative/types';
import type { Discipline } from '../../core/project';
import { layoutPanels, removePanel, setGutter, setPanelScene, type ReadingDirection } from '../../core/studio/panels';
import { usesDrawers } from '../../core/layout';
import { newId } from '../../core/id';
import {
  GRID_PREFIX,
  applyGrid,
  canAddPerspective,
  clearGrid,
  detectAreas,
  openPerspectiveLayer,
  perspectiveLayer,
} from '../../core/studio/perspective';
import { MAX_LAYERS } from '../../core/studio/types';
import { activeLayer } from '../../core/studio/layers';
import { HIGH_LATENCY_MS, LatencyMeter, type LatencyStats } from '../../core/studio/latency';
import type { PillPlacement } from '../../core/studio/pill';
import { hasStrokes, type SheetContext, type SheetTarget } from '../../core/studio/sheets';
import { canChangeTemplate, defaultTemplate, templateOf } from '../../core/studio/templates';
import { BRUSH_KINDS, PALETTE, SIZES } from '../../core/studio/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { loadFavoriteFigures, loadPill, saveFavoriteFigures, savePill } from '../../storage/preferences';
import { addFavorite, leastUsed, MAX_FAVORITES, removeFavorite, renameFavorite, noteUse, type Favorite } from '../../core/studio/favorites';
import { canAddSketchLayer, fitSketches, openSketchLayer, sketchLayer, sketchUnlocked } from '../../core/studio/sketchFit';
import { SketchFigureControls } from './SketchFigureControls';
import { LetteringControls } from './LetteringControls';
import { RecorderControls, RecordingBadge } from './RecorderControls';
import { useCanvasRecorder } from './useCanvasRecorder';
import {
  addText,
  canAddLettering,
  canAddText,
  letteringBlock,
  MAX_TEXTS,
  newBalloon,
  openLetteringLayer,
  putText,
  removeText,
  textsOf,
  type BalloonStyle,
} from '../../core/studio/lettering';
import { SaveIndicator } from '../vault/SaveIndicator';
import { DrawingCanvas, type Brush } from './DrawingCanvas';
import { FloatingPill } from './FloatingPill';
import { Layer0Controls, sceneLabel } from './Layer0Controls';
import { PerspectiveControls } from './PerspectiveControls';
import { RulerControls } from './RulerControls';
import { MannequinControls } from './MannequinControls';
import { MAX_FIGURES, newFigure, type BodyId, type Figure } from '../../core/studio/mannequin';
import {
  addFigure,
  canAddFigure,
  canAddMannequins,
  figureBlock,
  figuresOf,
  openMannequinLayer,
  putFigure,
  removeFigure,
} from '../../core/studio/mannequinLayer';
import { defaultRuler, setAngleDegrees, withKind, type Ruler } from '../../core/studio/ruler';
import { LayersPanel } from './LayersPanel';
import { SceneContext } from './SceneContext';
import layerStyles from './LayersPanel.module.css';
import { BrushOptions, EditTools, IconTool, SizeAndColor } from './ToolControls';
import { useDrawing } from './useDrawing';
import styles from './Studio.module.css';

interface Props {
  projectId: string;
  mode: LayoutMode;
  discipline: Discipline;
  /** Scenes of the Screen 1 narrative; undefined for Storyboard, which has no Capa Cero. */
  scenes: readonly NarrativeScene[] | undefined;
  /** Drawing the sheet of one scene or shot ("Dibujar esta escena") instead of the general page. */
  sheet?: {
    target: SheetTarget;
    context: SheetContext | undefined;
    onBack: () => void;
  };
}

const TOAST_MS = 3500;

/** Single-key shortcuts for the edit tools. */
const TOOL_KEYS: Partial<Record<string, Brush['tool']>> = {
  l: 'line',
  r: 'rect',
  o: 'ellipse',
  s: 'select',
  w: 'warp',
  i: 'picker',
};

/** `?latency` in the URL shows the stroke latency panel. */
const showLatency = () => {
  try {
    return new URLSearchParams(window.location.search).has('latency');
  } catch {
    return false;
  }
};

/** Screen 2 (Scene Studio): one page to draw on, with Capa Cero paneling for sequential art. */
export function StudioView({ projectId, mode, discipline, scenes, sheet }: Props) {
  const template = defaultTemplate(discipline);
  const state = useDrawing(projectId, sheet?.target, template);
  const [brush, setBrush] = useState<Brush>({
    tool: 'brush',
    kind: 'ink',
    color: PALETTE[0],
    opacity: 1,
    size: SIZES[1],
    stabilizer: 2,
    symmetry: false,
    perspectiveSnap: false,
  });
  const [fitRequest, setFitRequest] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pill, setPill] = useState<PillPlacement>(loadPill);
  /** Tablet mode: the layers drawer (opposite the floating bar). */
  const [layersOpen, setLayersOpen] = useState(false);
  const meter = useMemo(() => new LatencyMeter(), []);
  const tablet = usesDrawers(mode);
  const loading = state.status === 'loading';

  // Capa Cero (Manga, Webtoon, Comic, Manhua).
  const paneling = scenes !== undefined;
  const [layer0On, setLayer0On] = useState(false);
  const layer0Mode = paneling && layer0On;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const direction: ReadingDirection = discipline === 'manga' ? 'rtl' : 'ltr';
  const current = activeLayer(state.drawing);
  const layer0 = state.drawing.layer0;
  const panels = useMemo(
    () => (layer0 ? layoutPanels(layer0, state.drawing, direction) : []),
    [layer0, state.drawing, direction],
  );
  const selected = panels.find((p) => p.id === selectedId);
  const labels = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of panels) {
      const label = scenes && sceneLabel(scenes, p.sceneId);
      if (label) map.set(p.id, label);
    }
    return map;
  }, [panels, scenes]);

  // A new page format (or undoing one) shows the whole new page.
  const { width: pageWidth, height: pageHeight } = state.drawing;
  useEffect(() => setFitRequest((n) => n + 1), [pageWidth, pageHeight]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(id);
  }, [toast]);

  const toggleLayer0 = () => {
    setLayer0On((on) => !on);
    setSelectedId(null);
    setPerspectiveOn(false);
    setFiguresOn(false);
    setSketchOn(false);
  };

  // Perspective assistant: guides and grid live on the «Perspectiva» layer, at the bottom of the page.
  const P = t.studio.perspective;
  const H = t.studio.toolHints;
  const [perspectiveOn, setPerspectiveOn] = useState(false);
  const perspLayer = perspectiveLayer(state.drawing);
  const detected = useMemo(
    () => (perspLayer ? detectAreas(state.drawing) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [perspLayer?.strokes, state.drawing.width, state.drawing.height, state.drawing.layer0],
  );
  const togglePerspective = () => {
    if (perspectiveOn) {
      setPerspectiveOn(false);
      return;
    }
    if (!canAddPerspective(state.drawing)) {
      setToast(fill(P.full, { max: String(MAX_LAYERS) }));
      return;
    }
    state.apply((d) => openPerspectiveLayer(d, P.layerName));
    setLayer0On(false);
    setFiguresOn(false);
    setSketchOn(false);
    setSelectedId(null);
    setPerspectiveOn(true);
    setBrush((b) => ({ ...b, tool: 'line' }));
  };
  const detect = () => {
    const layer = perspectiveLayer(state.drawing);
    if (!layer) return;
    if (layer.locked) {
      setToast(P.locked);
      return;
    }
    const areas = detectAreas(state.drawing);
    const ok = areas.flatMap((a) => (a.detection.ok ? [a.detection.perspective] : []));
    if (!ok.length) {
      setToast(areas.some((a) => !a.detection.ok && a.detection.reason === 'parallel') ? P.parallel : P.few);
      return;
    }
    state.apply((d) => applyGrid(d, newId));
    setBrush((b) => ({ ...b, perspectiveSnap: true }));
    const missing = areas.length - ok.length;
    const panels = areas.filter((a) => a.panelId && a.detection.ok).length;
    const found = panels > 1 ? fill(P.foundPanels, { n: String(panels) }) : fill(P.found, { kind: P.kinds[ok[0]!.kind] });
    setToast(missing ? `${found} ${fill(P.foundSome, { n: String(missing) })}` : found);
  };
  const removeGrid = () => {
    if (perspLayer?.locked) setToast(P.locked);
    else state.apply(clearGrid);
  };
  const perspectiveControls = (floating: boolean) => (
    <PerspectiveControls
      floating={floating}
      current={detected}
      hasGrid={!!perspLayer?.strokes.some((s) => s.id.startsWith(GRID_PREFIX))}
      snap={brush.perspectiveSnap}
      onDetect={detect}
      onClear={removeGrid}
      onSnap={(on) => setBrush((b) => ({ ...b, perspectiveSnap: on }))}
    />
  );
  // Drawing ruler: a view aid over the page, not saved in the drawing.
  const R = t.studio.ruler;
  const [ruler, setRuler] = useState<Ruler | null>(null);
  const toggleRuler = () => {
    if (ruler) {
      setRuler(null);
      return;
    }
    setRuler(defaultRuler('straight', state.drawing));
    setPerspectiveOn(false);
    setFiguresOn(false);
    setSketchOn(false);
    setLayer0On(false);
    setSelectedId(null);
    setBrush((b) => (b.tool === 'brush' || b.tool === 'eraser' ? b : { ...b, tool: 'brush' }));
  };
  const rulerControls = (floating: boolean) =>
    ruler && (
      <RulerControls
        floating={floating}
        ruler={ruler}
        onKind={(kind) => setRuler((r) => r && withKind(r, kind))}
        onAngle={(deg) => setRuler((r) => r && setAngleDegrees(r, deg))}
        onCentre={() =>
          setRuler((r) => r && { ...r, cx: state.drawing.width / 2, cy: state.drawing.height / 2 })
        }
        onRemove={() => setRuler(null)}
      />
    );

  // 3D mannequins: posable reference figures on the «Muñecos» layer, near the bottom of the page.
  const M = t.studio.mannequin;
  const [figuresOn, setFiguresOn] = useState(false);
  const [selectedFigure, setSelectedFigure] = useState<string | null>(null);
  const figures = figuresOf(state.drawing);
  const figure = figures.find((f) => f.id === selectedFigure) ?? null;
  const baseScale = (state.drawing.height * 0.6) / 175;
  const figureWarning = () => {
    const blocked = figureBlock(state.drawing);
    if (blocked) setToast(blocked === 'locked' ? M.locked : M.hidden);
    return !!blocked;
  };
  const toggleFigures = () => {
    if (figuresOn) {
      setFiguresOn(false);
      setSelectedFigure(null);
      return;
    }
    if (!canAddMannequins(state.drawing)) {
      setToast(M.full);
      return;
    }
    state.apply((d) => openMannequinLayer(d, M.layerName));
    setFiguresOn(true);
    setSketchOn(false);
    setRuler(null);
    setPerspectiveOn(false);
    setLayer0On(false);
    setSelectedId(null);
  };
  /** A new figure from the library; each one stands a little to the right of the last. */
  const addFromLibrary = (body: BodyId, from?: Figure) => {
    if (!canAddFigure(state.drawing)) {
      setToast(fill(M.tooMany, { n: String(MAX_FIGURES) }));
      return;
    }
    if (figureWarning()) return;
    const id = newId();
    const n = figures.length;
    state.apply((d) => {
      const base = from ? { ...from, id } : newFigure(id, body, d);
      const step = d.width * 0.12;
      const placed = from ? { ...base, x: base.x + step, y: base.y } : { ...base, x: base.x + ((n % 5) - (n % 5 > 2 ? 5 : 0)) * step };
      return addFigure(openMannequinLayer(d, M.layerName), placed);
    });
    setSelectedFigure(id);
  };
  const figureControls = (floating: boolean) => (
    <MannequinControls
      floating={floating}
      figure={figure}
      baseScale={baseScale}
      canAdd={figures.length < MAX_FIGURES}
      onAdd={(body) => addFromLibrary(body)}
      onChange={(next, key) => {
        if (figureWarning()) return;
        state.apply((d) => putFigure(d, next), key);
      }}
      onDuplicate={() => figure && addFromLibrary('meso', figure)}
      onRemove={() => {
        if (!figure || figureWarning()) return;
        state.apply((d) => removeFigure(d, figure.id));
        setSelectedFigure(null);
      }}
      onFavorite={() => figure && saveFavorite(figure)}
      onDone={() => {
        setFiguresOn(false);
        setSelectedFigure(null);
      }}
    />
  );

  // «Boceto a muñeco»: favourite mannequins, each with a colour; sketching with
  // that colour and pressing «Ajustar» fits the mannequin to the sketch.
  const S = t.studio.sketchFit;
  const [favorites, setFavoritesState] = useState<Favorite[]>(loadFavoriteFigures);
  const setFavorites = (next: Favorite[]) => {
    setFavoritesState(next);
    saveFavoriteFigures(next);
  };
  const [sketchOn, setSketchOn] = useState(false);
  const [sketching, setSketching] = useState<string | null>(null);
  const [fitting, setFitting] = useState(false);
  const unlocked = sketchUnlocked(state.drawing);
  const saveFavorite = (f: Figure) => {
    const out = favorites.length >= MAX_FAVORITES ? leastUsed(favorites) : undefined;
    const name = fill(M.favoriteName, { n: String(favorites.length + 1) });
    setFavorites(addFavorite(favorites, newId(), name, f, Date.now()));
    setToast(out ? fill(M.favoriteReplaced, { name, old: out.name }) : fill(M.favoriteSaved, { name }));
  };
  const toggleSketch = () => {
    if (sketchOn) {
      setSketchOn(false);
      return;
    }
    setSketchOn(true);
    setFiguresOn(false);
    setSelectedFigure(null);
    setPerspectiveOn(false);
    setLayer0On(false);
    setSelectedId(null);
    setRuler(null);
  };
  const pickFavorite = (f: Favorite) => {
    if (!canAddSketchLayer(state.drawing)) {
      setToast(S.full);
      return;
    }
    if (!sketchLayer(state.drawing) || state.drawing.activeLayerId !== sketchLayer(state.drawing)!.id) {
      state.apply((d) => openSketchLayer(d, S.layerName));
    }
    setBrush((b) => ({ ...b, tool: 'brush', color: f.color, opacity: 1 }));
    setSketching(f.id);
    setFavorites(noteUse(favorites, f.id, Date.now()));
  };
  const fitAll = () => {
    const layer = sketchLayer(state.drawing);
    if (layer?.locked) {
      setToast(S.sketchLocked);
      return;
    }
    setFitting(true);
    // Let the button show «Ajustando…» before the work starts.
    window.setTimeout(() => {
      try {
        const r = fitSketches(state.drawing, favorites, M.layerName);
        if (r.drawing === state.drawing || r.fitted.size === 0) {
          setToast(r.skipped > 0 ? (canAddMannequins(state.drawing) ? S.sketchLocked : S.full) : S.nothing);
          return;
        }
        state.apply(() => r.drawing);
        let next = favorites;
        let n = 0;
        for (const [id, count] of r.fitted) {
          n += count;
          next = noteUse(next, id, Date.now());
        }
        setFavorites(next);
        if (r.skipped > 0) setToast(fill(S.tooMany, { n: String(n) }));
        else setToast(n === 1 ? S.fitted.one : fill(S.fitted.other, { n: String(n) }));
      } finally {
        setFitting(false);
      }
    }, 30);
  };
  const sketchControls = (floating: boolean) => (
    <SketchFigureControls
      floating={floating}
      unlocked={unlocked}
      favorites={favorites}
      current={favorites.find((f) => f.id === sketching) ?? null}
      fitting={fitting}
      onPick={pickFavorite}
      onRename={(f, name) => setFavorites(renameFavorite(favorites, f.id, name))}
      onRemove={(f) => {
        setFavorites(removeFavorite(favorites, f.id));
        setSketching(null);
      }}
      onFit={fitAll}
      onDone={() => setSketchOn(false)}
    />
  );

  // Lettering: speech balloons and captions on the «Diálogos» layer, on top of the page.
  const LT = t.studio.lettering;
  const [letteringOn, setLetteringOn] = useState(false);
  const [selectedText, setSelectedText] = useState<string | null>(null);
  const [balloonStyle, setBalloonStyle] = useState<BalloonStyle>('speech');
  const balloon = textsOf(state.drawing).find((b) => b.id === selectedText) ?? null;
  // Another mode closes this one.
  useEffect(() => {
    if (layer0On || perspectiveOn || figuresOn || sketchOn || ruler) setLetteringOn(false);
  }, [layer0On, perspectiveOn, figuresOn, sketchOn, ruler]);
  const letteringWarning = () => {
    const blocked = letteringBlock(state.drawing);
    if (blocked) setToast(blocked === 'locked' ? LT.locked : LT.hidden);
    return !!blocked;
  };
  const toggleLettering = () => {
    if (letteringOn) {
      setLetteringOn(false);
      setSelectedText(null);
      return;
    }
    if (!canAddLettering(state.drawing)) {
      setToast(fill(LT.full, { max: String(MAX_LAYERS) }));
      return;
    }
    state.apply((d) => openLetteringLayer(d, LT.layerName));
    setLayer0On(false);
    setPerspectiveOn(false);
    setFiguresOn(false);
    setSketchOn(false);
    setRuler(null);
    setSelectedId(null);
    setLetteringOn(true);
  };
  /** A new balloon at `at` (page units), or in the middle of the page. */
  const addBalloon = (at?: { x: number; y: number }) => {
    if (!canAddText(state.drawing)) {
      setToast(fill(LT.tooMany, { n: String(MAX_TEXTS) }));
      return;
    }
    if (letteringWarning()) return;
    const id = newId();
    const n = textsOf(state.drawing).length;
    const place = at ?? { x: state.drawing.width * (0.35 + (n % 3) * 0.15), y: state.drawing.height * (0.2 + (n % 4) * 0.15) };
    state.apply((d) => addText(openLetteringLayer(d, LT.layerName), newBalloon(id, place, d, balloonStyle)));
    setSelectedText(id);
  };
  const letteringControls = (floating: boolean) => (
    <LetteringControls
      floating={floating}
      balloon={balloon}
      canAdd={textsOf(state.drawing).length < MAX_TEXTS}
      style={balloonStyle}
      onStyle={setBalloonStyle}
      onAdd={() => addBalloon()}
      onChange={(next, key) => {
        if (letteringWarning()) return;
        state.apply((d) => putText(d, next), key);
      }}
      onRemove={() => {
        if (!balloon || letteringWarning()) return;
        state.apply((d) => removeText(d, balloon.id));
        setSelectedText(null);
      }}
      onDone={() => {
        setLetteringOn(false);
        setSelectedText(null);
      }}
    />
  );

  // Canvas recorder: films the page (not the screen) in real time or as a timelapse.
  const recorder = useCanvasRecorder(state.drawing, direction);
  const [recorderOn, setRecorderOn] = useState(false);
  const recorderPanel = (floating: boolean) => (
    <RecorderControls recorder={recorder} floating={floating} onClose={() => setRecorderOn(false)} />
  );

  const removeSelected = () => {
    if (!layer0 || !selected) return;
    state.setLayer0(removePanel(layer0, selected.id));
    setSelectedId(null);
  };

  const placePill = (p: PillPlacement) => {
    setPill(p);
    savePill(p);
  };

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y, B (brush), E (eraser), 1–5 (brush presets).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (layer0Mode && !mod && (e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault();
        removeSelected();
      } else if (layer0Mode && e.key === 'Escape') {
        setSelectedId(null);
      } else if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) state.redo();
        else state.undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        state.redo();
      } else if (!mod && key === 'b') {
        setBrush((b) => ({ ...b, tool: 'brush' }));
      } else if (!mod && key === 'e') {
        setBrush((b) => ({ ...b, tool: 'eraser' }));
      } else if (!mod && !layer0Mode && TOOL_KEYS[key]) {
        const tool = TOOL_KEYS[key]!;
        setBrush((b) => ({ ...b, tool }));
      } else if (!mod && /^[1-9]$/.test(key) && BRUSH_KINDS[Number(key) - 1]) {
        // 1–5: brush presets, in the order shown in the toolbar.
        const kind = BRUSH_KINDS[Number(key) - 1]!;
        setBrush((b) => ({ ...b, tool: 'brush', kind }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function layer0Controls(floating: boolean) {
    return (
      <Layer0Controls
        floating={floating}
        gutter={layer0?.gutter}
        direction={direction}
        selected={selected}
        scenes={scenes ?? []}
        onGutter={(g, key) => layer0 && state.setLayer0(setGutter(layer0, g), key)}
        onScene={(sceneId) => layer0 && selected && state.setLayer0(setPanelScene(layer0, selected.id, sceneId))}
        onRemove={removeSelected}
      />
    );
  }

  function layersPanel(drawer: boolean) {
    return (
      <LayersPanel
        drawing={state.drawing}
        actions={state}
        paneling={paneling}
        page={{
          template: templateOf(state.drawing),
          canChange: canChangeTemplate(state.drawing),
          onChange: state.setTemplate,
        }}
        onClose={drawer ? () => setLayersOpen(false) : undefined}
        side={drawer && pill.side === 'right' ? 'left' : 'right'}
      />
    );
  }

  return (
    <div className={styles.view}>
      {sheet && (
        <SceneContext
          projectId={projectId}
          target={sheet.target}
          template={template}
          context={sheet.context}
          drawn={hasStrokes(state.drawing)}
          onBack={sheet.onBack}
        />
      )}
      {!tablet && (
        <div className={styles.toolbar} role="toolbar" aria-label={t.studio.toolsLabel}>
          <div className={styles.group}>
            <IconTool
              glyph="brush"
              label={t.studio.brush}
              hint={H.brush}
              on={brush.tool === 'brush'}
              onClick={() => setBrush({ ...brush, tool: 'brush' })}
            />
            <IconTool
              glyph="eraser"
              label={t.studio.eraser}
              hint={H.eraser}
              on={brush.tool === 'eraser'}
              onClick={() => setBrush({ ...brush, tool: 'eraser' })}
            />
            {paneling && (
              <IconTool glyph="layer0" label={t.studio.layer0.toggle} hint={H.layer0} on={layer0Mode} onClick={toggleLayer0} />
            )}
            <IconTool glyph="perspective" label={P.toggle} hint={H.perspective} on={perspectiveOn} onClick={togglePerspective} />
            <IconTool glyph="ruler" label={R.toggle} hint={H.ruler} on={!!ruler} onClick={toggleRuler} />
            <IconTool glyph="figures" label={M.toggle} hint={H.figures} on={figuresOn} onClick={toggleFigures} />
            <IconTool glyph="sketch" label={S.toggle} hint={H.sketch} on={sketchOn} onClick={toggleSketch} />
            <IconTool glyph="lettering" label={LT.toggle} hint={H.lettering} on={letteringOn} onClick={toggleLettering} />
            <IconTool glyph="record" label={t.studio.recorder.toggle} hint={H.record} on={recorderOn} onClick={() => setRecorderOn((o) => !o)} />
          </div>
          <BrushOptions brush={brush} onChange={setBrush} />
          <EditTools brush={brush} onChange={setBrush} />
          <SizeAndColor brush={brush} onChange={setBrush} />
          <span className={styles.spacer} />
          <SaveIndicator status={state.status} />
          <IconTool glyph="undo" label={t.studio.undo} hint={H.undo} onClick={state.undo} disabled={!state.canUndo} />
          <IconTool glyph="redo" label={t.studio.redo} hint={H.redo} onClick={state.redo} disabled={!state.canRedo} />
          <IconTool glyph="fit" label={t.studio.fit} hint={H.fit} onClick={() => setFitRequest((n) => n + 1)} />
          <IconTool
            glyph="clear"
            label={t.studio.clear}
            hint={H.clear}
            onClick={() => setConfirmClear(true)}
            disabled={current.strokes.length === 0 || current.locked}
          />
        </div>
      )}


      {layer0Mode && !tablet && layer0Controls(false)}
      {perspectiveOn && !layer0Mode && !tablet && perspectiveControls(false)}
      {ruler && !layer0Mode && !perspectiveOn && !tablet && rulerControls(false)}
      {figuresOn && !layer0Mode && !tablet && figureControls(false)}
      {sketchOn && !layer0Mode && !figuresOn && !tablet && sketchControls(false)}
      {letteringOn && !tablet && letteringControls(false)}
      {recorderOn && !tablet && recorderPanel(false)}

      {confirmClear && (
        <div className={styles.notice} role="alertdialog" aria-label={t.studio.clear}>
          <span>{fill(t.studio.clearPrompt, { name: current.name })}</span>
          <button type="button" className={styles.tool} onClick={() => setConfirmClear(false)}>
            {t.studio.cancel}
          </button>
          <button
            type="button"
            className={`${styles.tool} ${styles.danger}`}
            onClick={() => {
              state.clear();
              setConfirmClear(false);
            }}
          >
            {t.studio.clearAction}
          </button>
        </div>
      )}

      <div className={styles.body}>
      <div className={styles.stage} data-pill-host>
        {!loading && (
          <DrawingCanvas
            drawing={state.drawing}
            brush={brush}
            onStrokes={state.addStrokes}
            onEdit={(change) => state.apply(change)}
            onPickColor={(color) =>
              setBrush((b) => ({ ...b, color, tool: b.tool === 'picker' ? 'brush' : b.tool }))
            }
            onUndo={state.undo}
            onRedo={state.redo}
            onTwoFingerHold={sketchOn && !fitting ? fitAll : undefined}
            meter={meter}
            fitRequest={fitRequest}
            layer0Mode={layer0Mode}
            direction={direction}
            labels={labels}
            selectedPanel={selected?.id ?? null}
            onSelectPanel={setSelectedId}
            onLayer0={(next) => state.setLayer0(next)}
            onCutRejected={(reason) =>
              setToast(reason === 'shape' ? t.studio.layer0.rejectedShape : t.studio.layer0.rejectedPanel)
            }
            ruler={ruler}
            onRuler={setRuler}
            figureMode={figuresOn && !layer0Mode}
            selectedFigure={selectedFigure}
            onSelectFigure={setSelectedFigure}
            letteringMode={letteringOn && !layer0Mode}
            selectedText={selectedText}
            onSelectText={setSelectedText}
            onAddText={addBalloon}
            onLive={recorder.onLive}
            onBlocked={(reason) =>
              setToast(
                fill(reason === 'locked' ? t.studio.layers.blockedLocked : t.studio.layers.blockedHidden, {
                  name: current.name,
                }),
              )
            }
          />
        )}
        {tablet && (
          <FloatingPill
            brush={brush}
            onBrush={setBrush}
            onUndo={state.undo}
            onRedo={state.redo}
            canUndo={state.canUndo}
            canRedo={state.canRedo}
            placement={pill}
            onPlacement={placePill}
            layer0={paneling ? { on: layer0Mode, onToggle: toggleLayer0 } : undefined}
            perspective={{ on: perspectiveOn, onToggle: togglePerspective }}
            ruler={{ on: !!ruler, onToggle: toggleRuler }}
            figures={{ on: figuresOn, onToggle: toggleFigures }}
            sketch={{ on: sketchOn, onToggle: toggleSketch }}
            lettering={{ on: letteringOn, onToggle: toggleLettering }}
            recorder={{ on: recorderOn, onToggle: () => setRecorderOn((o) => !o) }}
          />
        )}
        {layer0Mode && tablet && layer0Controls(true)}
        {perspectiveOn && !layer0Mode && tablet && perspectiveControls(true)}
        {ruler && !layer0Mode && !perspectiveOn && tablet && rulerControls(true)}
        {letteringOn && tablet && letteringControls(true)}
        {recorderOn && tablet && recorderPanel(true)}
        {!recorderOn && <RecordingBadge recorder={recorder} onOpen={() => setRecorderOn(true)} />}
        {figuresOn && !layer0Mode && tablet && figureControls(true)}
        {sketchOn && !layer0Mode && !figuresOn && tablet && sketchControls(true)}
        {toast && (
          <div className={styles.toast} role="status">
            {toast}
          </div>
        )}
        {showLatency() && <LatencyPanel meter={meter} />}
        {tablet && !layersOpen && (
          <button
            type="button"
            className={`${layerStyles.tab} ${pill.side === 'right' ? layerStyles.tabLeft : ''}`}
            onClick={() => setLayersOpen(true)}
            aria-expanded={false}
            aria-label={t.studio.layers.open}
            title={t.studio.layers.open}
            data-canvas-ui
          >
            {t.studio.layers.title} · {current.name}
          </button>
        )}
        {tablet && layersOpen && (
          layersPanel(true)
        )}
      </div>
      {!tablet && layersPanel(false)}
      </div>

      {!tablet && <p className={styles.hint}>{layer0Mode ? t.studio.layer0.hint : t.studio.hint}</p>}
    </div>
  );
}

function LatencyPanel({ meter }: { meter: LatencyMeter }) {
  const [stats, setStats] = useState<LatencyStats>(meter.stats());
  useEffect(() => {
    const id = window.setInterval(() => setStats(meter.stats()), 500);
    return () => window.clearInterval(id);
  }, [meter]);

  const round = (n: number) => n.toFixed(1);
  return (
    <div className={styles.latency} role="status" aria-label={t.studio.latency.title} data-canvas-ui>
      <strong>{t.studio.latency.title}</strong>
      {stats.count === 0 ? (
        <span>{t.studio.latency.none}</span>
      ) : (
        <>
          <span>
            {fill(t.studio.latency.stats, {
              median: round(stats.median),
              p95: round(stats.p95),
              max: round(stats.max),
              count: String(stats.count),
            })}
          </span>
          <span>{stats.median > HIGH_LATENCY_MS ? t.studio.latency.high : t.studio.latency.ok}</span>
        </>
      )}
      <button
        type="button"
        className={styles.tool}
        onClick={() => {
          meter.reset();
          setStats(meter.stats());
        }}
      >
        {t.studio.latency.reset}
      </button>
    </div>
  );
}
