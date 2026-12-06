import { t } from '../i18n';
import styles from './UnsupportedDevice.module.css';

export function UnsupportedDevice() {
  return (
    <main className={styles.wrap} role="alert">
      <h1 className={styles.title}>{t.unsupportedDevice.title}</h1>
      <p className={styles.body}>{t.unsupportedDevice.body}</p>
    </main>
  );
}
