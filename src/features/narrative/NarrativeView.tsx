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
import { useState, type ReactNode } from 'react';
import { addScene, assignBeat, deleteScene, moveScene, setTemplate, updateScene } from '../../core/narrative/edit';
import { generateNarrative } from '../../core/narrative/extract';
import { DEFAULT_TEMPLATE, TEMPLATE_IDS } from '../../core/narrative/templates';
import type { TemplateId } from '../../core/narrative/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { SaveIndicator } from '../vault/SaveIndicator';
import { SceneCard } from './SceneCard';
import { TensionChart } from './TensionChart';
import { CARD_GAP, CARD_WIDTH, PAD_X, trackWidth } from './layout';
import type { NarrativeState } from './useNarrative';
import styles from './Narrative.module.css';

interface Props {
  state: NarrativeState;
  sourceText: string;
  tabs: ReactNode;
}

export const narrativeSceneAnchor = (id: string) => `narrative-scene-${id}`;

export function NarrativeView({ state, sourceText, tabs }: Props) {
  const { narrative, status, apply, undo, canUndo } = state;
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const hasText = sourceText.trim().length > 0;
  const hasScenes = (narrative?.scenes.length ?? 0) > 0;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const generate = () => {
    const next = generateNarrative(sourceText, narrative?.templateId ?? DEFAULT_TEMPLATE);
    setConfirming(false);
    if (next.scenes.length === 0) {
      setMessage(t.narrative.noScenes);
      return;
    }
    setMessage(null);
    apply(next);
  };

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
          onClick={() => (hasScenes ? setConfirming(true) : generate())}
        >
          {narrative ? t.narrative.regenerate : t.narrative.generate}
        </button>
      </div>

      {confirming && (
        <div className={styles.notice} role="alertdialog" aria-label={t.narrative.regenerate}>
          <span>{t.narrative.regeneratePrompt}</span>
          <button type="button" className={styles.button} onClick={() => setConfirming(false)}>
            {t.storyboard.cancel}
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={generate}>
            {t.narrative.regenerateAction}
          </button>
        </div>
      )}
      {message && (
        <div className={styles.notice} role="status">
          {message}
        </div>
      )}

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
