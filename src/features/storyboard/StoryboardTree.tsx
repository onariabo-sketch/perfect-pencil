import type { Storyboard } from '../../core/storyboard/types';
import { t } from '../../i18n';
import { fill, formatSeconds } from '../../i18n/format';
import { sceneDuration } from '../../core/storyboard/edit';
import { sceneAnchor } from './SceneSection';
import styles from './Storyboard.module.css';

interface Props {
  storyboard: Storyboard | undefined;
  onSelectScene: (sceneId: string) => void;
}

/** Scene list for the left panel. */
export function StoryboardTree({ storyboard, onSelectScene }: Props) {
  if (!storyboard || storyboard.scenes.length === 0) return <>{t.storyboard.treeEmpty}</>;
  return (
    <ol className={styles.tree}>
      {storyboard.scenes.map((scene, i) => (
        <li key={scene.id}>
          <button type="button" className={styles.treeItem} onClick={() => onSelectScene(scene.id)}>
            <span className={styles.treeHeading}>
              {i + 1}. {scene.heading ?? t.storyboard.untitledScene}
            </span>
            <span className={styles.treeMeta}>
              {fill(t.storyboard.treeShots, { n: String(scene.shots.length) })} · {formatSeconds(sceneDuration(scene))}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function scrollToScene(sceneId: string) {
  document.getElementById(sceneAnchor(sceneId))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
