import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BRUSH_KINDS, MAX_SIZE, MIN_SIZE, PALETTE, SIZES, STABILIZER_MAX } from '../../core/studio/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { isShape, type Brush, type CanvasTool } from './DrawingCanvas';
import { ColorPicker } from './ColorPicker';
import { pushRecent } from '../../core/studio/color';
import { loadRecentColors, saveRecentColors } from '../../storage/preferences';
import { Glyph, type GlyphName } from '../../ui/Glyph';

/** Ink tools keep drawing with the brush; any other tool goes back to it when a colour or preset is chosen. */
const inkTool = (tool: CanvasTool): CanvasTool => (tool === 'brush' || isShape(tool) ? tool : 'brush');
import styles from './Studio.module.css';

interface Props {
  brush: Brush;
  onChange: (brush: Brush) => void;
}

interface IconToolProps {
  glyph: GlyphName;
  /** The tool's name: read by screen readers and shown first in its label. */
  label: string;
  /** What it does, shown under the name when the person hovers or long-presses. */
  hint: string;
  on?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}

/**
 * A tool shown as its symbol. The name and what it does appear in a label on
 * hover, long press or keyboard focus (src/ui/Tooltips.tsx).
 */
export function IconTool({ glyph, label, hint, on, disabled, onClick, className }: IconToolProps) {
  return (
    <button
      type="button"
      className={`${className ?? `${styles.tool} ${styles.iconTool}`} ${on ? styles.active : ''}`}
      aria-pressed={on === undefined ? undefined : on}
      aria-label={label}
      data-tip={`${label}: ${hint}`}
      disabled={disabled}
      onClick={onClick}
    >
      <Glyph name={glyph} />
    </button>
  );
}

/** Size presets, a size slider and colour swatches (shared by the toolbar and the pill popover). */
export function SizeAndColor({ brush, onChange }: Props) {
  return (
    <>
      <div className={styles.group} role="group" aria-label={t.studio.size}>
        {SIZES.map((s) => (
          <button
            key={s}
            type="button"
            className={`${styles.sizeButton} ${brush.size === s ? styles.active : ''}`}
            aria-pressed={brush.size === s}
            aria-label={fill(t.studio.sizeValue, { n: String(s) })}
            title={fill(t.studio.sizeValue, { n: String(s) })}
            onClick={() => onChange({ ...brush, size: s })}
          >
            <span
              className={styles.sizeDot}
              style={{
                width: Math.min(20, 3 + s / 2),
                height: Math.min(20, 3 + s / 2),
              }}
            />
          </button>
        ))}
        <input
          type="range"
          className={styles.slider}
          min={MIN_SIZE}
          max={MAX_SIZE}
          value={brush.size}
          aria-label={t.studio.size}
          onChange={(e) => onChange({ ...brush, size: Number(e.target.value) })}
        />
        <span className={styles.sizeLabel}>{fill(t.studio.sizeValue, { n: String(brush.size) })}</span>
      </div>
      <div className={styles.group} role="group" aria-label={t.studio.color}>
        {PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            className={`${styles.swatch} ${brush.color === c ? styles.active : ''}`}
            style={{ background: c }}
            aria-pressed={brush.color === c}
            aria-label={`${t.studio.color} ${c}`}
            title={c}
            onClick={() => onChange({ ...brush, color: c, tool: inkTool(brush.tool) })}
          />
        ))}
        <ColorButton brush={brush} onChange={onChange} />
      </div>
    </>
  );
}

/** Opens the colour picker; shows the current colour and opacity. */
function ColorButton({ brush, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>(loadRecentColors);
  const button = useRef<HTMLButtonElement>(null);
  const openedWith = useRef(brush.color);
  const P = t.studio.picker;

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  // Remember the colour chosen when the picker closes.
  const color = brush.color;
  useEffect(() => {
    if (open) {
      openedWith.current = color;
      return;
    }
    if (color === openedWith.current) return;
    openedWith.current = color;
    setRecent((r) => {
      const next = pushRecent(r, color);
      saveRecentColors(next);
      return next;
    });
    // Only the closing matters, not every colour while dragging.
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`${styles.colorOpen} ${open ? styles.active : ''}`}
        aria-label={P.open}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={`${P.open}: ${P.openHint}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={styles.colorOpenChip}>
          <span style={{ background: brush.color, opacity: brush.opacity }} />
        </span>
        {brush.opacity < 1 && <span className={styles.colorOpenPct}>{Math.round(brush.opacity * 100)}%</span>}
      </button>
      {open &&
        createPortal(
          <ColorPicker
            color={brush.color}
            opacity={brush.opacity}
            recent={recent}
            anchor={button.current}
            onChange={(c, opacity) => onChange({ ...brush, color: c, opacity, tool: inkTool(brush.tool) })}
            onClose={close}
          />,
          document.body,
        )}
    </>
  );
}

/** Brush presets and the stabilizer (shared by the toolbar and the pill popover). */
export function BrushOptions({ brush, onChange }: Props) {
  const B = t.studio.brushes;
  return (
    <>
      <div className={styles.group} role="group" aria-label={B.label}>
        {BRUSH_KINDS.map((kind, i) => {
          const on = (brush.tool === 'brush' || isShape(brush.tool)) && brush.kind === kind;
          return (
            <button
              key={kind}
              type="button"
              className={`${styles.tool} ${styles.iconTool} ${on ? styles.active : ''}`}
              aria-pressed={on}
              aria-label={B[kind]}
              data-tip={`${B[kind]} (${i + 1}): ${B[`${kind}Hint`]}`}
              onClick={() => onChange({ ...brush, tool: inkTool(brush.tool), kind })}
            >
              <BrushIcon kind={kind} />
            </button>
          );
        })}
      </div>
      <label className={styles.group} title={t.studio.stabilizerHint}>
        <span className={styles.sizeLabel}>{t.studio.stabilizer}</span>
        <input
          type="range"
          className={styles.slider}
          min={0}
          max={STABILIZER_MAX}
          value={brush.stabilizer}
          aria-label={t.studio.stabilizer}
          onChange={(e) => onChange({ ...brush, stabilizer: Number(e.target.value) })}
        />
        <span className={styles.sizeLabel}>{brush.stabilizer === 0 ? t.studio.stabilizerOff : brush.stabilizer}</span>
      </label>
    </>
  );
}

const EDIT_TOOLS = ['line', 'rect', 'ellipse', 'select', 'warp', 'picker'] as const;

/** Shapes, selection, warp, the colour picker and symmetry (shared by the toolbar and the pill popover). */
export function EditTools({ brush, onChange }: Props) {
  const T = t.studio.tools;
  const pick = (tool: CanvasTool) => onChange({ ...brush, tool: brush.tool === tool ? 'brush' : tool });
  return (
    <div className={styles.group} role="group" aria-label={T.label}>
      {EDIT_TOOLS.map((tool) => {
        const on = brush.tool === tool;
        return (
          <button
            key={tool}
            type="button"
            className={`${styles.tool} ${styles.iconTool} ${on ? styles.active : ''}`}
            aria-pressed={on}
            aria-label={T[tool]}
            data-tip={`${T[tool]}: ${T[`${tool}Hint`]}`}
            onClick={() => pick(tool)}
          >
            <ToolIcon tool={tool} />
          </button>
        );
      })}
      <button
        type="button"
        className={`${styles.tool} ${styles.iconTool} ${brush.symmetry ? styles.active : ''}`}
        aria-pressed={brush.symmetry}
        aria-label={T.symmetry}
        data-tip={`${T.symmetry}: ${T.symmetryHint}`}
        onClick={() => onChange({ ...brush, symmetry: !brush.symmetry })}
      >
        <ToolIcon tool="symmetry" />
      </button>
    </div>
  );
}

/** Simple icons of our own for the edit tools. */
function ToolIcon({ tool }: { tool: (typeof EDIT_TOOLS)[number] | 'symmetry' }) {
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const };
  return (
    <svg className={styles.presetIcon} viewBox="0 0 24 16" aria-hidden="true">
      {tool === 'line' && <path d="M4 13 L20 3" {...line} />}
      {tool === 'rect' && <rect x={5} y={3} width={14} height={10} rx={1} {...line} />}
      {tool === 'ellipse' && <ellipse cx={12} cy={8} rx={8} ry={5} {...line} />}
      {tool === 'select' && <path d="M5 4 C 12 1, 21 4, 19 9 S 8 15, 5 10 Z" {...line} strokeDasharray="2 1.6" />}
      {tool === 'warp' && <path d="M3 11 C 8 11, 9 4, 12 4 S 16 11, 21 11" {...line} />}
      {tool === 'picker' && <path d="M15 3 L19 7 M17 5 L8 14 L5 14 L5 11 L14 2" {...line} />}
      {tool === 'symmetry' && (
        <>
          <path d="M12 2 L12 14" {...line} strokeDasharray="1.5 1.5" />
          <path d="M10 4 C 5 5, 5 11, 10 12 M14 4 C 19 5, 19 11, 14 12" {...line} />
        </>
      )}
    </svg>
  );
}

/** A small drawn sample of each preset (our own simple shapes). */
function BrushIcon({ kind }: { kind: Brush['kind'] }) {
  const path = 'M2 12 C 6 4, 10 4, 13 8 S 19 13, 22 5';
  return (
    <svg className={styles.presetIcon} viewBox="0 0 24 16" aria-hidden="true">
      {kind === 'round' && <path d={path} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />}
      {kind === 'ink' && (
        <path d="M2 12 C 6 4, 10 4, 13 8 S 19 13, 22 5 C 18 11, 14 10, 12.5 9 S 6 6, 2 12 Z" fill="currentColor" />
      )}
      {kind === 'pencil' && (
        <path d={path} fill="none" stroke="currentColor" strokeWidth={1.4} strokeDasharray="1.2 0.8" strokeLinecap="round" />
      )}
      {kind === 'marker' && (
        <path d={path} fill="none" stroke="currentColor" strokeOpacity={0.45} strokeWidth={4.5} strokeLinecap="round" />
      )}
      {kind === 'airbrush' && (
        <>
          <path d={path} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={6} strokeLinecap="round" />
          <path d={path} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth={3} strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
