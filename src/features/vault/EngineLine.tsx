import { useState, type ReactNode } from 'react';
import { engineFor } from '../../core/engine';
import type { Discipline, Project } from '../../core/project';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import styles from './EngineLine.module.css';

interface Props {
  project: Project;
  /** Changes the project's type (text and cards are kept). */
  onConvert: (discipline: Discipline) => Promise<void>;
  /** Other project settings shown at the end of the line. */
  children?: ReactNode;
}

/** Says which engine the project uses and why; offers turning it into a storyboard. */
export function EngineLine({ project, onConvert, children }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [convertedFrom, setConvertedFrom] = useState<Discipline | null>(null);
  const [busy, setBusy] = useState(false);
  const engine = engineFor(project.discipline);
  const discipline = t.disciplines[project.discipline];

  const convert = async (to: Discipline, from: Discipline | null) => {
    setBusy(true);
    try {
      await onConvert(to);
      setConvertedFrom(from);
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.line} role="note">
      <span className={styles.text}>
        {convertedFrom
          ? fill(t.engineLine.converted, { from: t.disciplines[convertedFrom] })
          : fill(t.engineLine[engine], { discipline })}
      </span>

      {confirming ? (
        <span className={styles.confirm} role="alertdialog" aria-label={t.engineLine.convert}>
          <span>{t.engineLine.convertPrompt}</span>
          <button type="button" className={styles.button} onClick={() => setConfirming(false)} disabled={busy}>
            {t.engineLine.cancel}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            onClick={() => void convert('storyboard', project.discipline)}
            disabled={busy}
          >
            {t.engineLine.convertAction}
          </button>
        </span>
      ) : convertedFrom ? (
        <button
          type="button"
          className={styles.button}
          onClick={() => void convert(convertedFrom, null)}
          disabled={busy}
        >
          {fill(t.engineLine.undoConvert, { from: t.disciplines[convertedFrom] })}
        </button>
      ) : (
        engine === 'dramaticCurve' && (
          <button type="button" className={styles.button} onClick={() => setConfirming(true)}>
            {t.engineLine.convert}
          </button>
        )
      )}
      {children}
    </div>
  );
}
