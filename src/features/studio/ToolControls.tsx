import { BRUSH_KINDS, MAX_SIZE, MIN_SIZE, PALETTE, SIZES, STABILIZER_MAX } from '../../core/studio/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import type { Brush } from './DrawingCanvas';
import styles from './Studio.module.css';

interface Props {
  brush: Brush;
  onChange: (brush: Brush) => void;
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
            onClick={() => onChange({ ...brush, color: c, tool: 'brush' })}
          />
        ))}
        <input
          type="color"
          className={styles.colorInput}
          value={brush.color}
          aria-label={t.studio.customColor}
          title={t.studio.customColor}
          onChange={(e) => onChange({ ...brush, color: e.target.value, tool: 'brush' })}
        />
      </div>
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
          const on = brush.tool === 'brush' && brush.kind === kind;
          return (
            <button
              key={kind}
              type="button"
              className={`${styles.tool} ${styles.preset} ${on ? styles.active : ''}`}
              aria-pressed={on}
              title={`${B[kind]} (${i + 1}): ${B[`${kind}Hint`]}`}
              onClick={() => onChange({ ...brush, tool: 'brush', kind })}
            >
              <BrushIcon kind={kind} />
              {B[kind]}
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
