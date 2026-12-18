import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import type { ShotGeneration } from './useShotGeneration';
import styles from './Storyboard.module.css';

interface Props {
  gen: ShotGeneration;
  /** Shown in the text view to jump to the generated shots. */
  onShowShots?: () => void;
}

/** Confirmation, "text changed" and generation messages, shared by both tabs. */
export function GenerationBar({ gen, onShowShots }: Props) {
  const { notice } = gen;

  if (gen.confirming) {
    return (
      <div className={styles.notice} role="alertdialog" aria-label={t.storyboard.regenerate}>
        <span>{t.storyboard.regeneratePrompt}</span>
        <button type="button" className={styles.button} onClick={gen.cancel}>
          {t.storyboard.cancel}
        </button>
        <button type="button" className={`${styles.button} ${styles.primary}`} onClick={gen.confirm}>
          {t.storyboard.regenerateAction}
        </button>
      </div>
    );
  }

  return (
    <>
      {notice?.kind === 'noStructure' && (
        <div className={`${styles.notice} ${styles.noticeColumn}`} role="alert">
          <strong>{t.storyboard.noStructureTitle}</strong>
          <span>{t.storyboard.noStructureHelp}</span>
          <div className={styles.noticeActions}>
            <button type="button" className={styles.button} onClick={gen.dismiss}>
              {t.storyboard.cancel}
            </button>
            <button type="button" className={`${styles.button} ${styles.primary}`} onClick={gen.byParagraphs}>
              {t.storyboard.byParagraphs}
            </button>
          </div>
        </div>
      )}
      {notice?.kind === 'empty' && (
        <div className={styles.notice} role="status">
          <span>{t.storyboard.noScenes}</span>
        </div>
      )}
      {notice?.kind === 'generated' && (
        <div className={styles.notice} role="status">
          <span>
            {notice.shots === 1 ? t.storyboard.generatedOne : fill(t.storyboard.generated, { n: String(notice.shots) })}
            {notice.ignored > 0 &&
              ` ${fill(notice.ignored === 1 ? t.storyboard.ignoredNotesOne : t.storyboard.ignoredNotes, {
                n: String(notice.ignored),
                marker: notice.endMarker ?? '',
              })}`}
          </span>
          {onShowShots && (
            <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onShowShots}>
              {t.storyboard.showShots}
            </button>
          )}
          {gen.canUndoGeneration && (
            <button
              type="button"
              className={styles.button}
              onClick={gen.undoGeneration}
              aria-label={t.storyboard.undoGeneratedLabel}
            >
              {t.storyboard.undoGenerated}
            </button>
          )}
          <button type="button" className={styles.dismiss} onClick={gen.dismiss} aria-label={t.storyboard.dismiss}>
            ×
          </button>
        </div>
      )}
      {gen.stale && notice?.kind !== 'noStructure' && (
        <div className={styles.notice} role="status">
          <span>{t.storyboard.stale}</span>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={gen.request}>
            {t.storyboard.regenerate}
          </button>
        </div>
      )}
    </>
  );
}
