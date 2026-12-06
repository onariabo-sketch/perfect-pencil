import type { Narrative } from '../../core/narrative/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { beatName } from './beatName';
import { narrativeSceneAnchor } from './NarrativeView';
import styles from './Narrative.module.css';

interface Props {
  narrative: Narrative | undefined;
  onSelectScene: (sceneId: string) => void;
}

export function NarrativeTree({ narrative, onSelectScene }: Props) {
  if (!narrative || narrative.scenes.length === 0) return <>{t.narrative.treeEmpty}</>;
  return (
    <ol className={styles.tree}>
      {narrative.scenes.map((scene, i) => (
        <li key={scene.id}>
          <button type="button" className={styles.treeItem} onClick={() => onSelectScene(scene.id)}>
            <span className={styles.treeHeading}>
              {i + 1}. {scene.title}
            </span>
            <span className={styles.treeMeta}>
              {fill(t.narrative.treeTension, { n: String(scene.tension) })}
              {scene.beatId ? ` · ${beatName(narrative.templateId, scene.beatId)}` : ''}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function scrollToNarrativeScene(sceneId: string) {
  document
    .getElementById(narrativeSceneAnchor(sceneId))
    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
}
