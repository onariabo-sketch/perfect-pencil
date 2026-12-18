import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { clampPillY, type PillPlacement } from '../../core/studio/pill';
import { t } from '../../i18n';
import type { Brush } from './DrawingCanvas';
import { BrushOptions, EditTools, SizeAndColor } from './ToolControls';
import { Glyph } from '../../ui/Glyph';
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
  lettering?: { on: boolean; onToggle: () => void };
  recorder?: { on: boolean; onToggle: () => void };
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
  lettering,
  recorder,
}: Props) {
  const H = t.studio.toolHints;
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
        data-tip={`${t.studio.movePill}: ${H.movePill}`}
        onPointerDown={onGrip}
        onPointerMove={onGripMove}
        onPointerUp={onGripUp}
        onPointerCancel={onGripUp}
      >
        <Glyph name="grip" />
      </button>
      <button
        type="button"
        className={`${styles.pillButton} ${brush.tool === 'brush' ? styles.active : ''}`}
        aria-pressed={brush.tool === 'brush'}
        aria-label={t.studio.brush}
        data-tip={`${t.studio.brush}: ${H.brush}`}
        onClick={() => onBrush({ ...brush, tool: 'brush' })}
      >
        <Glyph name="brush" size={24} />
      </button>
      <button
        type="button"
        className={`${styles.pillButton} ${brush.tool === 'eraser' ? styles.active : ''}`}
        aria-pressed={brush.tool === 'eraser'}
        aria-label={t.studio.eraser}
        data-tip={`${t.studio.eraser}: ${H.eraser}`}
        onClick={() => onBrush({ ...brush, tool: 'eraser' })}
      >
        <Glyph name="eraser" size={24} />
      </button>
      <button
        type="button"
        className={`${styles.pillButton} ${open ? styles.active : ''}`}
        aria-expanded={open}
        aria-label={t.studio.sizeAndColor}
        data-tip={`${t.studio.sizeAndColor}: ${H.sizeAndColor}`}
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
          data-tip={`${t.studio.perspective.label}: ${H.perspective}`}
          onClick={perspective.onToggle}
        >
          <Glyph name="perspective" size={24} />
        </button>
      )}
      {ruler && (
        <button
          type="button"
          className={`${styles.pillButton} ${ruler.on ? styles.active : ''}`}
          aria-pressed={ruler.on}
          aria-label={t.studio.ruler.label}
          data-tip={`${t.studio.ruler.label}: ${H.ruler}`}
          onClick={ruler.onToggle}
        >
          <Glyph name="ruler" size={24} />
        </button>
      )}
      {figures && (
        <button
          type="button"
          className={`${styles.pillButton} ${figures.on ? styles.active : ''}`}
          aria-pressed={figures.on}
          aria-label={t.studio.mannequin.label}
          data-tip={`${t.studio.mannequin.label}: ${H.figures}`}
          onClick={figures.onToggle}
        >
          <Glyph name="figures" size={24} />
        </button>
      )}
      {sketch && (
        <button
          type="button"
          className={`${styles.pillButton} ${sketch.on ? styles.active : ''}`}
          aria-pressed={sketch.on}
          aria-label={t.studio.sketchFit.label}
          data-tip={`${t.studio.sketchFit.label}: ${H.sketch}`}
          onClick={sketch.onToggle}
        >
          <Glyph name="sketch" size={24} />
        </button>
      )}
      {lettering && (
        <button
          type="button"
          className={`${styles.pillButton} ${lettering.on ? styles.active : ''}`}
          aria-pressed={lettering.on}
          aria-label={t.studio.lettering.label}
          data-tip={`${t.studio.lettering.label}: ${H.lettering}`}
          onClick={lettering.onToggle}
        >
          <Glyph name="lettering" size={24} />
        </button>
      )}
      {recorder && (
        <button
          type="button"
          className={`${styles.pillButton} ${recorder.on ? styles.active : ''}`}
          aria-pressed={recorder.on}
          aria-label={t.studio.recorder.label}
          data-tip={`${t.studio.recorder.label}: ${H.record}`}
          onClick={recorder.onToggle}
        >
          <Glyph name="record" size={24} />
        </button>
      )}
      {layer0 && (
        <button
          type="button"
          className={`${styles.pillButton} ${layer0.on ? styles.active : ''}`}
          aria-pressed={layer0.on}
          aria-label={t.studio.layer0.toggle}
          data-tip={`${t.studio.layer0.toggle}: ${H.layer0}`}
          onClick={layer0.onToggle}
        >
          <Glyph name="layer0" size={24} />
        </button>
      )}
      <button
        type="button"
        className={styles.pillButton}
        onClick={onUndo}
        disabled={!canUndo}
        aria-label={t.studio.undo}
        data-tip={`${t.studio.undo}: ${H.undo}`}
      >
        <Glyph name="undo" size={24} />
      </button>
      <button
        type="button"
        className={styles.pillButton}
        onClick={onRedo}
        disabled={!canRedo}
        aria-label={t.studio.redo}
        data-tip={`${t.studio.redo}: ${H.redo}`}
      >
        <Glyph name="redo" size={24} />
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
        data-tip={`${t.studio.swapHand}: ${H.swapHand}`}
      >
        <Glyph name="swap" />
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
