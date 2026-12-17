import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { clampPillY, type PillPlacement } from '../../core/studio/pill';
import { t } from '../../i18n';
import type { Brush } from './DrawingCanvas';
import { BrushOptions, EditTools, SizeAndColor } from './ToolControls';
import styles from './Studio.module.css';

interface Props {
  brush: Brush;
  onBrush: (brush: Brush) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  placement: PillPlacement;
  onPlacement: (p: PillPlacement) => void;
  /** Capa Cero toggle, for disciplines with paneling. */
  layer0?: { on: boolean; onToggle: () => void };
  /** Perspective assistant toggle. */
  perspective?: { on: boolean; onToggle: () => void };
  /** Drawing ruler toggle. */
  ruler?: { on: boolean; onToggle: () => void };
  /** 3D mannequins toggle. */
  figures?: { on: boolean; onToggle: () => void };
  /** «Boceto a muñeco». */
  sketch?: { on: boolean; onToggle: () => void };
}

/**
 * Tablet mode: one small floating bar with 5 tools (Brush, Eraser, Size and
 * colour, Undo, Redo), plus the perspective assistant, the ruler, the mannequins and, in sequential-art
 * projects, the Capa Cero toggle. The size and colour popover also holds the
 * brush presets and the edit tools (shapes, select, warp, picker, symmetry).
 * It can be dragged up and down and switched to the other hand.
 */
export function FloatingPill({
  brush,
  onBrush,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  placement,
  onPlacement,
  layer0,
  perspective,
  ruler,
  figures,
  sketch,
}: Props) {
  const [open, setOpen] = useState(false);
  const drag = useRef<{
    startY: number;
    startShare: number;
    height: number;
  } | null>(null);

  const onGrip = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const host = e.currentTarget.closest('[data-pill-host]');
    if (!host) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      startY: e.clientY,
      startShare: placement.y,
      height: host.getBoundingClientRect().height,
    };
  };
  const onGripMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.height === 0) return;
    onPlacement({
      ...placement,
      y: clampPillY(d.startShare + (e.clientY - d.startY) / d.height),
    });
  };
  const onGripUp = () => {
    drag.current = null;
  };

  return (
    <div
      className={`${styles.pill} ${placement.side === 'left' ? styles.pillLeft : styles.pillRight}`}
      style={{ top: `${placement.y * 100}%` }}
      role="toolbar"
      aria-label={t.studio.toolsLabel}
      aria-orientation="vertical"
      data-canvas-ui
    >
      <button
        type="button"
        className={styles.grip}
        aria-label={t.studio.movePill}
        title={t.studio.movePill}
        onPointerDown={onGrip}
        onPointerMove={onGripMove}
        onPointerUp={onGripUp}
        onPointerCancel={onGripUp}
      >
        ⋯
      </button>
      <button
        type="button"
        className={`${styles.pillButton} ${brush.tool === 'brush' ? styles.active : ''}`}
        aria-pressed={brush.tool === 'brush'}
        aria-label={t.studio.brush}
        title={t.studio.brush}
        onClick={() => onBrush({ ...brush, tool: 'brush' })}
      >
        ✎
      </button>
      <button
        type="button"
        className={`${styles.pillButton} ${brush.tool === 'eraser' ? styles.active : ''}`}
        aria-pressed={brush.tool === 'eraser'}
        aria-label={t.studio.eraser}
        title={t.studio.eraser}
        onClick={() => onBrush({ ...brush, tool: 'eraser' })}
      >
        ⌫
      </button>
      <button
        type="button"
        className={`${styles.pillButton} ${open ? styles.active : ''}`}
        aria-expanded={open}
        aria-label={t.studio.sizeAndColor}
        title={t.studio.sizeAndColor}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={styles.pillColor} style={{ background: brush.color }} />
      </button>
      {perspective && (
        <button
          type="button"
          className={`${styles.pillButton} ${perspective.on ? styles.active : ''}`}
          aria-pressed={perspective.on}
          aria-label={t.studio.perspective.label}
          title={t.studio.perspective.label}
          onClick={perspective.onToggle}
        >
          ⟁
        </button>
      )}
      {ruler && (
        <button
          type="button"
          className={`${styles.pillButton} ${ruler.on ? styles.active : ''}`}
          aria-pressed={ruler.on}
          aria-label={t.studio.ruler.label}
          title={t.studio.ruler.label}
          onClick={ruler.onToggle}
        >
          📏
        </button>
      )}
      {figures && (
        <button
          type="button"
          className={`${styles.pillButton} ${figures.on ? styles.active : ''}`}
          aria-pressed={figures.on}
          aria-label={t.studio.mannequin.label}
          title={t.studio.mannequin.label}
          onClick={figures.onToggle}
        >
          🧍
        </button>
      )}
      {sketch && (
        <button
          type="button"
          className={`${styles.pillButton} ${sketch.on ? styles.active : ''}`}
          aria-pressed={sketch.on}
          aria-label={t.studio.sketchFit.label}
          title={t.studio.sketchFit.label}
          onClick={sketch.onToggle}
        >
          ✍️
        </button>
      )}
      {layer0 && (
        <button
          type="button"
          className={`${styles.pillButton} ${layer0.on ? styles.active : ''}`}
          aria-pressed={layer0.on}
          aria-label={t.studio.layer0.toggle}
          title={t.studio.layer0.toggle}
          onClick={layer0.onToggle}
        >
          ▦
        </button>
      )}
      <button
        type="button"
        className={styles.pillButton}
        onClick={onUndo}
        disabled={!canUndo}
        aria-label={t.studio.undo}
        title={t.studio.undo}
      >
        ↶
      </button>
      <button
        type="button"
        className={styles.pillButton}
        onClick={onRedo}
        disabled={!canRedo}
        aria-label={t.studio.redo}
        title={t.studio.redo}
      >
        ↷
      </button>
      <button
        type="button"
        className={styles.grip}
        onClick={() =>
          onPlacement({
            ...placement,
            side: placement.side === 'left' ? 'right' : 'left',
          })
        }
        aria-label={t.studio.swapHand}
        title={t.studio.swapHand}
      >
        ⇄
      </button>

      {open && (
        <div className={`${styles.popover} ${placement.side === 'left' ? styles.popoverRight : styles.popoverLeft}`}>
          <BrushOptions brush={brush} onChange={onBrush} />
          <EditTools brush={brush} onChange={onBrush} />
          <SizeAndColor brush={brush} onChange={onBrush} />
        </div>
      )}
    </div>
  );
}
