import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import {
  addNode,
  canMergeWithNext,
  canSplit,
  deleteShot,
  mergeWithNext,
  moveShot,
  sceneDuration,
  splitDialogue,
  updateShot,
} from '../../core/storyboard/edit';
import { sheetKey, type SceneSheets, type SheetTarget } from '../../core/studio/sheets';
import type { Storyboard, StoryboardScene } from '../../core/storyboard/types';
import { t } from '../../i18n';
import { fill, formatSeconds } from '../../i18n/format';
import { ShotCard } from './ShotCard';
import type { ApplyOptions } from './useStoryboard';
import styles from './Storyboard.module.css';

interface Props {
  storyboard: Storyboard;
  scene: StoryboardScene;
  number: number;
  apply: (next: Storyboard, options?: ApplyOptions) => void;
  sheets: SceneSheets;
  onDraw: (target: SheetTarget) => void;
}

export const sceneAnchor = (id: string) => `scene-${id}`;

export function SceneSection({ storyboard: sb, scene, number, apply, sheets, onDraw }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = scene.shots.findIndex((s) => s.id === active.id);
    const to = scene.shots.findIndex((s) => s.id === over.id);
    apply(moveShot(sb, scene.id, from, to));
  };

  return (
    <section className={styles.scene} id={sceneAnchor(scene.id)} aria-label={fill(t.storyboard.scene, { n: String(number) })}>
      <header className={styles.sceneHead}>
        <span className={styles.sceneNumber}>{fill(t.storyboard.scene, { n: String(number) })}</span>
        <h3 className={styles.sceneHeading}>{scene.heading ?? t.storyboard.untitledScene}</h3>
        <span className={styles.sceneDuration}>{formatSeconds(sceneDuration(scene))}</span>
        <span className={styles.spacer} />
        <button type="button" className={styles.small} onClick={() => apply(addNode(sb, scene.id, 'silent'))}>
          {t.storyboard.addSilent}
        </button>
        <button type="button" className={styles.small} onClick={() => apply(addNode(sb, scene.id, 'insert'))}>
          {t.storyboard.addInsert}
        </button>
      </header>

      {scene.shots.length === 0 ? (
        <p className={styles.sceneEmpty}>{t.storyboard.sceneEmpty}</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={scene.shots.map((s) => s.id)} strategy={rectSortingStrategy}>
            <div className={styles.grid}>
              {scene.shots.map((shot, i) => (
                <ShotCard
                  key={shot.id}
                  shot={shot}
                  label={fill(t.storyboard.shotNumber, { n: `${number}.${i + 1}` })}
                  canSplit={canSplit(sb, shot.id)}
                  canMerge={canMergeWithNext(sb, shot.id)}
                  onChange={(patch, coalesce) => apply(updateShot(sb, shot.id, patch), coalesce ? { coalesce } : {})}
                  onSplit={() => apply(splitDialogue(sb, shot.id))}
                  onMerge={() => apply(mergeWithNext(sb, shot.id))}
                  onDelete={() => apply(deleteShot(sb, shot.id))}
                  sheet={sheets[sheetKey({ kind: 'shot', id: shot.id })]}
                  onDraw={() => onDraw({ kind: 'shot', id: shot.id })}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </section>
  );
}
