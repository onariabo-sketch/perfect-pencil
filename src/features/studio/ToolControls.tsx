import { MAX_SIZE, MIN_SIZE, PALETTE, SIZES } from '../../core/studio/types';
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
