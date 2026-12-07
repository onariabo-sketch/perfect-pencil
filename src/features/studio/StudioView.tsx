import { useEffect, useMemo, useState } from 'react';
import type { LayoutMode } from '../../core/layout';
import { usesDrawers } from '../../core/layout';
import { HIGH_LATENCY_MS, LatencyMeter, type LatencyStats } from '../../core/studio/latency';
import type { PillPlacement } from '../../core/studio/pill';
import { PALETTE, SIZES } from '../../core/studio/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { loadPill, savePill } from '../../storage/preferences';
import { SaveIndicator } from '../vault/SaveIndicator';
import { DrawingCanvas, type Brush } from './DrawingCanvas';
import { FloatingPill } from './FloatingPill';
import { SizeAndColor } from './ToolControls';
import { useDrawing } from './useDrawing';
import styles from './Studio.module.css';

interface Props {
  projectId: string;
  mode: LayoutMode;
}

/** `?latency` in the URL shows the stroke latency panel. */
const showLatency = () => {
  try {
    return new URLSearchParams(window.location.search).has('latency');
  } catch {
    return false;
  }
};

/** Screen 2 (Scene Studio), stage 2A: one page to draw on. */
export function StudioView({ projectId, mode }: Props) {
  const state = useDrawing(projectId);
  const [brush, setBrush] = useState<Brush>({
    tool: 'brush',
    color: PALETTE[0],
    size: SIZES[1],
  });
  const [fitRequest, setFitRequest] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pill, setPill] = useState<PillPlacement>(loadPill);
  const meter = useMemo(() => new LatencyMeter(), []);
  const tablet = usesDrawers(mode);
  const loading = state.status === 'loading';

  const placePill = (p: PillPlacement) => {
    setPill(p);
    savePill(p);
  };

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y, B (brush), E (eraser).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z') {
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
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={styles.view}>
      {!tablet && (
        <div className={styles.toolbar} role="toolbar" aria-label={t.studio.toolsLabel}>
          <div className={styles.group}>
            <button
              type="button"
              className={`${styles.tool} ${brush.tool === 'brush' ? styles.active : ''}`}
              aria-pressed={brush.tool === 'brush'}
              onClick={() => setBrush({ ...brush, tool: 'brush' })}
              title={`${t.studio.brush} (B)`}
            >
              {t.studio.brush}
            </button>
            <button
              type="button"
              className={`${styles.tool} ${brush.tool === 'eraser' ? styles.active : ''}`}
              aria-pressed={brush.tool === 'eraser'}
              onClick={() => setBrush({ ...brush, tool: 'eraser' })}
              title={`${t.studio.eraser} (E)`}
            >
              {t.studio.eraser}
            </button>
          </div>
          <SizeAndColor brush={brush} onChange={setBrush} />
          <span className={styles.spacer} />
          <SaveIndicator status={state.status} />
          <button type="button" className={styles.tool} onClick={state.undo} disabled={!state.canUndo} title="Ctrl+Z">
            {t.studio.undo}
          </button>
          <button
            type="button"
            className={styles.tool}
            onClick={state.redo}
            disabled={!state.canRedo}
            title="Ctrl+Shift+Z"
          >
            {t.studio.redo}
          </button>
          <button type="button" className={styles.tool} onClick={() => setFitRequest((n) => n + 1)}>
            {t.studio.fit}
          </button>
          <button
            type="button"
            className={styles.tool}
            onClick={() => setConfirmClear(true)}
            disabled={state.drawing.strokes.length === 0}
          >
            {t.studio.clear}
          </button>
        </div>
      )}

      {confirmClear && (
        <div className={styles.notice} role="alertdialog" aria-label={t.studio.clear}>
          <span>{t.studio.clearPrompt}</span>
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

      <div className={styles.stage} data-pill-host>
        {!loading && (
          <DrawingCanvas
            drawing={state.drawing}
            brush={brush}
            onStroke={state.addStroke}
            onUndo={state.undo}
            onRedo={state.redo}
            meter={meter}
            fitRequest={fitRequest}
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
          />
        )}
        {showLatency() && <LatencyPanel meter={meter} />}
      </div>

      {!tablet && <p className={styles.hint}>{t.studio.hint}</p>}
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
