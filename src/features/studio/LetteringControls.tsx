import { useRef } from 'react';
import { BALLOON_STYLES, MAX_TEXT_LENGTH, TAILED, type BalloonStyle, type TextBalloon } from '../../core/studio/lettering';
import { t } from '../../i18n';
import styles from './Studio.module.css';
import own from './Lettering.module.css';

interface Props {
  /** The balloon being edited, or none (then only «Nuevo globo» and the hint show). */
  balloon: TextBalloon | null;
  canAdd: boolean;
  /** The style a new balloon gets: the last one picked. */
  style: BalloonStyle;
  onStyle: (style: BalloonStyle) => void;
  onAdd: () => void;
  /** `key` groups typing or one slider drag into a single undo step (null: its own step). */
  onChange: (next: TextBalloon, key: string | null) => void;
  onRemove: () => void;
  onDone: () => void;
  /** Floating card over the canvas (tablet) instead of a toolbar row. */
  floating?: boolean;
}

const L = t.studio.lettering;

/** Speech balloons and captions: the style, the words, the letter size and the tail of the selected one. */
export function LetteringControls({ balloon, canAdd, style, onStyle, onAdd, onChange, onRemove, onDone, floating }: Props) {
  const session = useRef(0);
  const newSession = () => {
    session.current += 1;
  };
  const key = (what: string) => `text-${balloon?.id ?? ''}-${what}-${session.current}`;
  const current = balloon?.style ?? style;
  const pickStyle = (s: BalloonStyle) => {
    onStyle(s);
    if (!balloon || balloon.style === s) return;
    const next: TextBalloon = { ...balloon, style: s };
    // A style with a tail gets one back if it had none.
    if (TAILED.includes(s) && !next.tail) next.tail = { x: balloon.x - balloon.w * 0.3, y: balloon.y + balloon.size * 4 };
    onChange(next, null);
  };

  return (
    <div
      className={`${floating ? styles.layer0Card : styles.layer0Bar} ${floating ? styles.figureCard : ''}`}
      role="toolbar"
      aria-label={L.label}
      data-canvas-ui
    >
      <div className={styles.group} role="group" aria-label={L.style}>
        <span>{L.style}</span>
        {BALLOON_STYLES.map((s) => (
          <button
            key={s}
            type="button"
            className={`${styles.tool} ${current === s ? styles.active : ''}`}
            aria-pressed={current === s}
            onClick={() => pickStyle(s)}
          >
            {L.styles[s]}
          </button>
        ))}
      </div>
      <button type="button" className={styles.tool} disabled={!canAdd} onClick={onAdd}>
        {L.add}
      </button>
      {!balloon ? (
        <span className={styles.layer0Direction}>{L.pickHint}</span>
      ) : (
        <>
          <label className={styles.figureRow}>
            <span>{L.text}</span>
            <textarea
              key={balloon.id}
              className={own.text}
              value={balloon.text}
              maxLength={MAX_TEXT_LENGTH}
              placeholder={L.placeholder}
              // Only a new, empty balloon takes the keyboard: moving one shouldn't open it.
              autoFocus={!balloon.text}
              rows={2}
              onFocus={newSession}
              onChange={(e) => onChange({ ...balloon, text: e.target.value }, key('text'))}
            />
          </label>
          <label className={styles.group}>
            <span>{L.size}</span>
            <input
              type="range"
              className={styles.slider}
              min={20}
              max={120}
              step={1}
              value={Math.round(balloon.size)}
              onPointerDown={newSession}
              onKeyDown={newSession}
              onChange={(e) => onChange({ ...balloon, size: Number(e.target.value) }, key('size'))}
            />
            <span className={styles.layer0Value}>{Math.round(balloon.size)}</span>
          </label>
          {TAILED.includes(balloon.style) && (
            <label className={styles.group}>
              <input
                type="checkbox"
                checked={!!balloon.tail}
                onChange={(e) => {
                  const next: TextBalloon = { ...balloon };
                  if (e.target.checked) next.tail = { x: balloon.x - balloon.w * 0.3, y: balloon.y + balloon.size * 4 };
                  else delete next.tail;
                  onChange(next, null);
                }}
              />
              <span>{L.tail}</span>
            </label>
          )}
          <span className={styles.layer0Direction}>{L.hint}</span>
          <button type="button" className={`${styles.tool} ${styles.danger}`} onClick={onRemove}>
            {L.remove}
          </button>
        </>
      )}
      <button type="button" className={`${styles.tool} ${styles.active}`} onClick={onDone}>
        {L.done}
      </button>
    </div>
  );
}
