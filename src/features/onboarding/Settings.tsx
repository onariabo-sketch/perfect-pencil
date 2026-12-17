import { useEffect, useState } from 'react';
import { persistenceStatus, type PersistenceStatus } from '../../storage/persistence';
import type { Answers } from '../../core/onboarding/profile';
import { THEME_CHOICES, type ThemeChoice } from '../../core/ui/theme';
import { t } from '../../i18n';
import { Onboarding } from './Onboarding';
import { ProfileFields } from './ProfileFields';
import styles from './Onboarding.module.css';

interface Props {
  answers: Answers;
  /** Applies and persists a change right away. */
  onChange: (next: Answers) => void;
  theme: ThemeChoice;
  onThemeChange: (theme: ThemeChoice) => void;
  onClose: () => void;
}

/** Every onboarding value, editable at any time, plus re-running the questionnaire. */
export function Settings({ answers, onChange, theme, onThemeChange, onClose }: Props) {
  const [rerun, setRerun] = useState(false);
  const [storage, setStorage] = useState<PersistenceStatus | 'checking'>('checking');

  useEffect(() => {
    let alive = true;
    void persistenceStatus().then((s) => alive && setStorage(s));
    return () => {
      alive = false;
    };
  }, []);

  if (rerun) {
    return (
      <Onboarding
        initial={answers}
        onCancel={() => setRerun(false)}
        onAccept={(next) => {
          onChange(next);
          setRerun(false);
        }}
      />
    );
  }

  return (
    <main className={styles.screen}>
      <div className={styles.card}>
        <h1 className={styles.title}>{t.settings.title}</h1>
        <p className={styles.hint}>{t.settings.body}</p>
        <ProfileFields answers={answers} onChange={onChange} />
        <div className={styles.row}>
          <label className={styles.rowLabel} htmlFor="settings-theme">
            {t.theme.label}
          </label>
          <select
            id="settings-theme"
            className={styles.select}
            value={theme}
            onChange={(e) => onThemeChange(THEME_CHOICES.find((c) => c === e.target.value) ?? theme)}
          >
            {THEME_CHOICES.map((c) => (
              <option key={c} value={c}>
                {t.theme.choices[c]}
              </option>
            ))}
          </select>
          <p className={styles.derived}>{t.theme.hint}</p>
        </div>
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t.backup.storageLabel}</span>
          <p className={storage === 'granted' || storage === 'checking' ? styles.storageOk : styles.storageWarn} role="status">
            {t.backup.storage[storage]}
          </p>
        </div>
        <div className={styles.rerun}>
          <button type="button" className={styles.button} onClick={() => setRerun(true)}>
            {t.settings.rerun}
          </button>
          <span className={styles.hint}>{t.settings.rerunHint}</span>
        </div>
        <div className={styles.actions}>
          <span />
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onClose}>
            {t.settings.back}
          </button>
        </div>
      </div>
    </main>
  );
}
