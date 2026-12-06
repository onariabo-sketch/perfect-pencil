import { useState } from 'react';
import type { Answers } from '../../core/onboarding/profile';
import { t } from '../../i18n';
import { Onboarding } from './Onboarding';
import { ProfileFields } from './ProfileFields';
import styles from './Onboarding.module.css';

interface Props {
  answers: Answers;
  /** Applies and persists a change right away. */
  onChange: (next: Answers) => void;
  onClose: () => void;
}

/** Every onboarding value, editable at any time, plus re-running the questionnaire. */
export function Settings({ answers, onChange, onClose }: Props) {
  const [rerun, setRerun] = useState(false);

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
