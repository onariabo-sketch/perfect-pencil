import { useState, type ReactNode } from 'react';
import { parseScreenplay } from '../../core/screenplay/parser';
import { shotCount, totalDuration } from '../../core/storyboard/edit';
import { generateStoryboard } from '../../core/storyboard/generate';
import { t } from '../../i18n';
import { fill, formatSeconds } from '../../i18n/format';
import { SaveIndicator } from '../vault/SaveIndicator';
import { SceneSection } from './SceneSection';
import type { StoryboardState } from './useStoryboard';
import styles from './Storyboard.module.css';

interface Props {
  state: StoryboardState;
  sourceText: string;
  tabs: ReactNode;
}

export function StoryboardView({ state, sourceText, tabs }: Props) {
  const { storyboard, status, apply, undo, canUndo } = state;
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const hasText = sourceText.trim().length > 0;
  const hasShots = storyboard !== undefined && shotCount(storyboard) > 0;

  const generate = () => {
    const next = generateStoryboard(parseScreenplay(sourceText));
    setConfirming(false);
    if (next.scenes.length === 0) {
      setMessage(t.storyboard.noScenes);
      return;
    }
    setMessage(null);
    apply(next);
  };

  return (
    <div className={styles.view}>
      <div className={styles.toolbar}>
        {tabs}
        {storyboard && (
          <span className={styles.summary}>
            {fill(t.storyboard.summary, {
              shots: String(shotCount(storyboard)),
              duration: formatSeconds(totalDuration(storyboard)),
            })}
          </span>
        )}
        <span className={styles.spacer} />
        <SaveIndicator status={status} />
        <button type="button" className={styles.button} onClick={undo} disabled={!canUndo}>
          {t.storyboard.undo}
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.primary}`}
          disabled={!hasText || status === 'loading'}
          onClick={() => (hasShots ? setConfirming(true) : generate())}
        >
          {storyboard ? t.storyboard.regenerate : t.storyboard.generate}
        </button>
      </div>

      {confirming && (
        <div className={styles.notice} role="alertdialog" aria-label={t.storyboard.regenerate}>
          <span>{t.storyboard.regeneratePrompt}</span>
          <button type="button" className={styles.button} onClick={() => setConfirming(false)}>
            {t.storyboard.cancel}
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={generate}>
            {t.storyboard.regenerateAction}
          </button>
        </div>
      )}
      {message && (
        <div className={styles.notice} role="status">
          {message}
        </div>
      )}

      <div className={styles.scroll}>
        {!storyboard ? (
          status !== 'loading' && <p className={styles.empty}>{hasText ? t.storyboard.empty : t.storyboard.needText}</p>
        ) : (
          storyboard.scenes.map((scene, i) => (
            <SceneSection
              key={scene.id}
              storyboard={storyboard}
              scene={scene}
              number={i + 1}
              apply={apply}
            />
          ))
        )}
      </div>
    </div>
  );
}
