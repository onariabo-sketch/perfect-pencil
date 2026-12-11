import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useState } from 'react';
import { sheetStatus, type SceneSheet } from '../../core/studio/sheets';
import { CAMERA_MOVES, SHOT_TYPES, type CameraMove, type Shot, type ShotType } from '../../core/storyboard/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { StatusBadge, Thumbnail } from '../studio/Thumbnail';
import thumbStyles from '../studio/Thumbnail.module.css';
import styles from './Storyboard.module.css';

interface Props {
  shot: Shot;
  label: string;
  canSplit: boolean;
  canMerge: boolean;
  onChange: (patch: Partial<Pick<Shot, 'shotType' | 'camera' | 'duration' | 'text'>>, coalesce?: string) => void;
  onSplit: () => void;
  onMerge: () => void;
  onDelete: () => void;
  /** This shot's drawing sheet, if any ("Dibujar este plano"). */
  sheet: SceneSheet | undefined;
  onDraw: () => void;
}

const MIN_DURATION = 0.5;
const MAX_DURATION = 120;

function DurationInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commit = () => {
    const parsed = Number.parseFloat(draft.replace(',', '.'));
    if (!Number.isFinite(parsed)) return setDraft(String(value));
    const clamped = Math.min(MAX_DURATION, Math.max(MIN_DURATION, Math.round(parsed * 2) / 2));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <input
      className={styles.duration}
      inputMode="decimal"
      aria-label={t.storyboard.durationLabel}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function ShotCard({ shot, label, canSplit, canMerge, onChange, onSplit, onMerge, onDelete, sheet, onDraw }: Props) {
  const status = sheetStatus(sheet);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: shot.id,
  });

  const style = { transform: CSS.Transform.toString(transform), transition };
  const isNode = shot.kind === 'silent' || shot.kind === 'insert';

  return (
    <article
      id={`shot-${shot.id}`}
      ref={setNodeRef}
      style={style}
      className={[styles.card, isNode ? styles[shot.kind] : '', isDragging ? styles.dragging : ''].join(' ')}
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
        {isNode && <span className={styles.kindBadge}>{t.storyboard.kinds[shot.kind]}</span>}
        <span className={styles.spacer} />
        <DurationInput value={shot.duration} onCommit={(duration) => onChange({ duration })} />
        <span className={styles.unit}>s</span>
      </header>

      <div className={styles.selects}>
        <label>
          <span>{t.storyboard.shotTypeLabel}</span>
          <select value={shot.shotType} onChange={(e) => onChange({ shotType: e.target.value as ShotType })}>
            {SHOT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.storyboard.shotTypes[type]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t.storyboard.cameraLabel}</span>
          <select value={shot.camera} onChange={(e) => onChange({ camera: e.target.value as CameraMove })}>
            {CAMERA_MOVES.map((move) => (
              <option key={move} value={move}>
                {t.storyboard.cameras[move]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {sheet && status !== 'notStarted' ? (
        <div className={styles.thumbFrame}>
          <span className={styles.frameNumber}>{label}</span>
          <Thumbnail drawing={sheet.drawing} width={72} />
        </div>
      ) : (
        <div className={styles.frame} aria-hidden="true">
          <span className={styles.frameNumber}>{label}</span>
          <span>{t.storyboard.shotTypes[shot.shotType]}</span>
        </div>
      )}
      <div className={styles.sheetRow}>
        <StatusBadge status={status} />
        <button type="button" className={thumbStyles.draw} onClick={onDraw}>
          {t.studio.sheet.drawShot}
        </button>
      </div>

      {shot.kind === 'dialogue' ? (
        <div className={styles.dialogue}>
          {shot.lines.map((line, i) => (
            <p key={i}>
              <strong>
                {line.character}
                {line.extension ? ` (${line.extension})` : ''}
              </strong>
              {line.parenthetical && <em> ({line.parenthetical})</em>} {line.text}
            </p>
          ))}
        </div>
      ) : (
        <textarea
          className={styles.description}
          value={shot.text}
          rows={3}
          placeholder={t.storyboard.nodePlaceholder[shot.kind]}
          aria-label={fill(t.storyboard.kinds[shot.kind], {})}
          onChange={(e) => onChange({ text: e.target.value }, `text:${shot.id}`)}
        />
      )}

      <footer className={styles.cardActions}>
        {canSplit && (
          <button type="button" className={styles.small} onClick={onSplit}>
            {t.storyboard.split}
          </button>
        )}
        {canMerge && (
          <button type="button" className={styles.small} onClick={onMerge}>
            {t.storyboard.merge}
          </button>
        )}
        <span className={styles.spacer} />
        <button type="button" className={`${styles.small} ${styles.subtle}`} onClick={onDelete}>
          {t.storyboard.delete}
        </button>
      </footer>
    </article>
  );
}
