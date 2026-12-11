import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TEMPLATES, expectedScene } from '../../core/narrative/templates';
import { MAX_TENSION, MIN_TENSION, type NarrativeScene, type TemplateId } from '../../core/narrative/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import type { ReadingDirection } from '../../core/studio/panels';
import type { SceneSheet } from '../../core/studio/sheets';
import type { PageSize } from '../../core/studio/templates';
import { SheetPreview } from '../studio/Thumbnail';
import { beatName } from './beatName';
import styles from './Narrative.module.css';

interface Props {
  scene: NarrativeScene;
  number: number;
  count: number;
  templateId: TemplateId;
  onChange: (patch: Partial<Pick<NarrativeScene, 'title' | 'summary' | 'tension'>>, coalesce?: string) => void;
  onBeat: (beatId: string | undefined) => void;
  onDelete: () => void;
  /** This scene's drawing sheet, if any ("Dibujar esta escena"). */
  sheet: SceneSheet | undefined;
  direction: ReadingDirection;
  page: PageSize;
  onDraw: () => void;
}

export function SceneCard({ scene, number, count, templateId, onChange, onBeat, onDelete, sheet, direction, page, onDraw }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: scene.id,
  });
  const label = fill(t.narrative.sceneNumber, { n: String(number) });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={[styles.card, scene.beatId ? styles.hasBeat : '', isDragging ? styles.dragging : ''].join(' ')}
      aria-label={label}
    >
      <header className={styles.cardHead}>
        <button
          type="button"
          ref={setActivatorNodeRef}
          className={styles.handle}
          aria-label={t.storyboard.dragHandle}
          title={t.storyboard.dragHandle}
          {...attributes}
          {...listeners}
        >
          ⠿
        </button>
        <span className={styles.number}>{label}</span>
        <span className={styles.spacer} />
        <button type="button" className={styles.subtle} onClick={onDelete}>
          {t.narrative.delete}
        </button>
      </header>

      <input
        className={styles.title}
        aria-label={t.narrative.titleLabel}
        value={scene.title}
        onChange={(e) => onChange({ title: e.target.value }, `title:${scene.id}`)}
      />

      <label className={styles.tension}>
        <span>
          {t.narrative.tensionLabel} <strong>{scene.tension}</strong>
        </span>
        <input
          type="range"
          min={MIN_TENSION}
          max={MAX_TENSION}
          step={1}
          value={scene.tension}
          onChange={(e) => onChange({ tension: Number(e.target.value) }, `tension:${scene.id}`)}
        />
      </label>

      <label className={styles.field}>
        <span>{t.narrative.beatLabel}</span>
        <select value={scene.beatId ?? ''} onChange={(e) => onBeat(e.target.value || undefined)}>
          <option value="">{t.narrative.noBeat}</option>
          {TEMPLATES[templateId].beats.map((beat) => (
            <option key={beat.id} value={beat.id}>
              {fill(t.narrative.beatExpected, {
                beat: beatName(templateId, beat.id),
                n: String(expectedScene(beat.position, count)),
              })}
            </option>
          ))}
        </select>
      </label>

      <textarea
        className={styles.summary}
        aria-label={t.narrative.summaryLabel}
        placeholder={t.narrative.summaryPlaceholder}
        value={scene.summary}
        rows={4}
        onChange={(e) => onChange({ summary: e.target.value }, `summary:${scene.id}`)}
      />

      <SheetPreview sheet={sheet} label={t.studio.sheet.drawScene} width={64} page={page} direction={direction} onDraw={onDraw} />
    </article>
  );
}
