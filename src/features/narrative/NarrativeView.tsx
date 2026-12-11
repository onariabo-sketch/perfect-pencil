import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { ReactNode } from 'react';
import { addScene, assignBeat, deleteScene, moveScene, setTemplate, updateScene } from '../../core/narrative/edit';
import { TEMPLATE_IDS } from '../../core/narrative/templates';
import type { TemplateId } from '../../core/narrative/types';
import type { ReadingDirection } from '../../core/studio/panels';
import { sheetKey, type SceneSheets, type SheetTarget } from '../../core/studio/sheets';
import type { PageSize } from '../../core/studio/templates';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { SaveIndicator } from '../vault/SaveIndicator';
import { SceneCard } from './SceneCard';
import { SceneGenerationBar } from './SceneGenerationBar';
import type { SceneGeneration } from './useSceneGeneration';
import { TensionChart } from './TensionChart';
import { CARD_GAP, CARD_WIDTH, PAD_X, trackWidth } from './layout';
import type { NarrativeState } from './useNarrative';
import styles from './Narrative.module.css';

interface Props {
  state: NarrativeState;
  sourceText: string;
  tabs: ReactNode;
  gen: SceneGeneration;
  /** Scene sheets, for the thumbnail and status of each card. */
  sheets: SceneSheets;
  onDraw: (target: SheetTarget) => void;
  direction: ReadingDirection;
  /** Format a new scene sheet starts with (shape of the empty thumbnail). */
  page: PageSize;
}

export const narrativeSceneAnchor = (id: string) => `narrative-scene-${id}`;

export function NarrativeView({ state, sourceText, tabs, gen, sheets, onDraw, direction, page }: Props) {
  const { narrative, status, apply, undo, canUndo } = state;
  const hasText = sourceText.trim().length > 0;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );


  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!narrative || !over || active.id === over.id) return;
    const from = narrative.scenes.findIndex((s) => s.id === active.id);
    const to = narrative.scenes.findIndex((s) => s.id === over.id);
    apply(moveScene(narrative, from, to));
  };

  return (
    <div className={styles.view}>
      <div className={styles.toolbar}>
        {tabs}
        {narrative && (
          <>
            <label className={styles.templatePicker}>
              <span>{t.narrative.templateLabel}</span>
              <select
                value={narrative.templateId}
                onChange={(e) => apply(setTemplate(narrative, e.target.value as TemplateId))}
              >
                {TEMPLATE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {t.narrative.templates[id]}
                  </option>
                ))}
              </select>
            </label>
            <span className={styles.muted}>{fill(t.narrative.summary, { n: String(narrative.scenes.length) })}</span>
          </>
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
          {narrative ? t.narrative.regenerate : t.narrative.generate}
        </button>
      </div>

      <SceneGenerationBar gen={gen} />

      {!narrative ? (
        status !== 'loading' && <p className={styles.empty}>{hasText ? t.narrative.empty : t.narrative.needText}</p>
      ) : (
        <div className={styles.scroll}>
          <div className={styles.track} style={{ width: trackWidth(narrative.scenes.length) }}>
            <TensionChart narrative={narrative} />
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={narrative.scenes.map((s) => s.id)} strategy={horizontalListSortingStrategy}>
                <div
                  className={styles.cards}
                  style={{ gap: CARD_GAP, padding: `0 ${PAD_X}px`, gridAutoColumns: CARD_WIDTH }}
                >
                  {narrative.scenes.map((scene, i) => (
                    <div key={scene.id} id={narrativeSceneAnchor(scene.id)}>
                      <SceneCard
                        scene={scene}
                        number={i + 1}
                        count={narrative.scenes.length}
                        templateId={narrative.templateId}
                        onChange={(patch, coalesce) =>
                          apply(updateScene(narrative, scene.id, patch), coalesce ? { coalesce } : {})
                        }
                        onBeat={(beatId) => apply(assignBeat(narrative, scene.id, beatId))}
                        onDelete={() => apply(deleteScene(narrative, scene.id))}
                        sheet={sheets[sheetKey({ kind: 'scene', id: scene.id })]}
                        direction={direction}
                        page={page}
                        onDraw={() => onDraw({ kind: 'scene', id: scene.id })}
                      />
                    </div>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>
          <div className={styles.addRow} style={{ paddingLeft: PAD_X }}>
            <button
              type="button"
              className={styles.button}
              onClick={() => apply(addScene(narrative, t.narrative.newSceneTitle))}
            >
              {t.narrative.addScene}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
