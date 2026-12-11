import type { ReactNode } from 'react';
import { shotCount, totalDuration } from '../../core/storyboard/edit';
import { t } from '../../i18n';
import { fill, formatSeconds } from '../../i18n/format';
import { SaveIndicator } from '../vault/SaveIndicator';
import { GenerationBar } from './GenerationBar';
import type { SceneSheets, SheetTarget } from '../../core/studio/sheets';
import { SceneSection } from './SceneSection';
import type { ShotGeneration } from './useShotGeneration';
import type { StoryboardState } from './useStoryboard';
import styles from './Storyboard.module.css';

interface Props {
  state: StoryboardState;
  sourceText: string;
  tabs: ReactNode;
  gen: ShotGeneration;
  /** Shot sheets, for the thumbnail and status of each card. */
  sheets: SceneSheets;
  onDraw: (target: SheetTarget) => void;
}

export function StoryboardView({ state, sourceText, tabs, gen, sheets, onDraw }: Props) {
  const { storyboard, status, apply, undo, canUndo } = state;
  const hasText = sourceText.trim().length > 0;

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
          onClick={gen.request}
        >
          {storyboard ? t.storyboard.regenerate : t.storyboard.generate}
        </button>
      </div>

      <GenerationBar gen={gen} />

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
              sheets={sheets}
              onDraw={onDraw}
            />
          ))
        )}
      </div>
    </div>
  );
}
