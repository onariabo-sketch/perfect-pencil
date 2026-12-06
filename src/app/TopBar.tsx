import type { LayoutMode } from '../core/layout';
import { t } from '../i18n';
import { ModeSelector } from './ModeSelector';
import styles from './TopBar.module.css';

interface Props {
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
}

export function TopBar({ mode, onModeChange }: Props) {
  return (
    <header className={styles.bar}>
      <span className={styles.brand}>{t.app.name}</span>
      <span className={styles.screen}>{t.app.screenVault}</span>
      <div className={styles.spacer} />
      <ModeSelector mode={mode} onChange={onModeChange} />
    </header>
  );
}
