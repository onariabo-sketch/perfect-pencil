import { LAYOUT_MODES, type LayoutMode } from '../core/layout';
import { t } from '../i18n';
import styles from './ModeSelector.module.css';

interface Props {
  mode: LayoutMode;
  onChange: (mode: LayoutMode) => void;
}

export function ModeSelector({ mode, onChange }: Props) {
  return (
    <div className={styles.group} role="radiogroup" aria-label={t.layout.selectorLabel}>
      {LAYOUT_MODES.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={m === mode}
          className={m === mode ? `${styles.option} ${styles.active}` : styles.option}
          onClick={() => onChange(m)}
          aria-label={t.layout.modes[m]}
          title={t.layout.modes[m]}
        >
          <span className={styles.full}>{t.layout.modes[m]}</span>
          <span className={styles.short}>
            {t.layout.modesShort[m]}
          </span>
        </button>
      ))}
    </div>
  );
}
