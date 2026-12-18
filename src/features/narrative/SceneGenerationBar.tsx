import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import type { SceneGeneration } from './useSceneGeneration';
import styles from './Narrative.module.css';

interface Props {
  gen: SceneGeneration;
  /** Shown in the text view to jump to the generated scenes. */
  onShowScenes?: () => void;
}

/** Confirmation, "text changed" and generation messages, shared by both tabs. */
export function SceneGenerationBar({ gen, onShowScenes }: Props) {
  const { notice } = gen;

  if (gen.confirming) {
    return (
      <div className={styles.notice} role="alertdialog" aria-label={t.narrative.regenerate}>
        <span>{t.narrative.regeneratePrompt}</span>
        <button type="button" className={styles.button} onClick={gen.cancel}>
          {t.storyboard.cancel}
        </button>
        <button type="button" className={`${styles.button} ${styles.primary}`} onClick={gen.confirm}>
          {t.narrative.regenerateAction}
        </button>
      </div>
    );
  }

  return (
    <>
      {notice?.kind === 'empty' && (
        <div className={styles.notice} role="status">
          <span>{t.narrative.noScenes}</span>
        </div>
      )}
      {notice?.kind === 'generated' && (
        <div className={styles.notice} role="status">
          <span>
            {notice.scenes === 1 ? t.narrative.generatedOne : fill(t.narrative.generated, { n: String(notice.scenes) })}
            {notice.byParagraphs && ` ${t.narrative.byParagraphsNote}`}
            {notice.ignored > 0 &&
              ` ${fill(notice.ignored === 1 ? t.narrative.ignoredNotesOne : t.narrative.ignoredNotes, {
                n: String(notice.ignored),
              })}`}
          </span>
          {onShowScenes && (
            <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onShowScenes}>
              {t.narrative.showScenes}
            </button>
          )}
          {gen.canUndoGeneration && (
            <button
              type="button"
              className={styles.button}
              onClick={gen.undoGeneration}
              aria-label={t.narrative.undoGeneratedLabel}
            >
              {t.narrative.undoGenerated}
            </button>
          )}
          <button type="button" className={styles.dismiss} onClick={gen.dismiss} aria-label={t.storyboard.dismiss}>
            ×
          </button>
        </div>
      )}
      {gen.stale && (
        <div className={styles.notice} role="status">
          <span>{t.narrative.stale}</span>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={gen.request}>
            {t.narrative.regenerate}
          </button>
        </div>
      )}
    </>
  );
}
