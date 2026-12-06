import { t } from '../i18n';
import styles from './TopBar.module.css';

export function TopBar() {
  return (
    <header className={styles.bar}>
      <span className={styles.brand}>{t.app.name}</span>
      <span className={styles.screen}>{t.app.screenVault}</span>
    </header>
  );
}
