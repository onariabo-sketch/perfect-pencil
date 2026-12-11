import { useState } from 'react';
import { t } from '../i18n';
import styles from './DemoBanner.module.css';

interface Props {
  onReset: () => Promise<void>;
  onExit: () => void;
}

/** Always-visible strip while Demo Mode is on (task 1.6). */
export function DemoBanner({ onReset, onExit }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const reset = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await onReset();
    } catch {
      setFailed(true);
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className={styles.banner} role="status">
      <span className={styles.badge}>DEMO</span>
      <span className={styles.text}>{failed ? t.demo.resetFailed : confirming ? t.demo.resetConfirm : t.demo.banner}</span>
      {confirming ? (
        <>
          <button type="button" className={styles.button} onClick={() => setConfirming(false)} disabled={busy}>
            {t.demo.cancel}
          </button>
          <button type="button" className={`${styles.button} ${styles.strong}`} onClick={() => void reset()} disabled={busy}>
            {t.demo.resetAction}
          </button>
        </>
      ) : (
        <>
          <button type="button" className={styles.button} onClick={() => setConfirming(true)}>
            {t.demo.reset}
          </button>
          <button type="button" className={`${styles.button} ${styles.strong}`} onClick={onExit}>
            {t.demo.exit}
          </button>
        </>
      )}
    </div>
  );
}
