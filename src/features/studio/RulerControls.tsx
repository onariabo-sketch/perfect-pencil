import { RULER_ANGLES, RULER_KINDS, shownDegrees, type Ruler, type RulerKind } from '../../core/studio/ruler';
import { t } from '../../i18n';
import styles from './Studio.module.css';

interface Props {
  ruler: Ruler;
  onKind: (kind: RulerKind) => void;
  onAngle: (degrees: number) => void;
  onCentre: () => void;
  onRemove: () => void;
  /** Floating card over the canvas (tablet) instead of a toolbar row. */
  floating?: boolean;
}

const R = t.studio.ruler;

/** Drawing ruler: its kind (straight, circle, oval), preset turns, centring and removing it. */
export function RulerControls({ ruler, onKind, onAngle, onCentre, onRemove, floating }: Props) {
  const degrees = shownDegrees(ruler);
  return (
    <div className={floating ? styles.layer0Card : styles.layer0Bar} role="toolbar" aria-label={R.label} data-canvas-ui>
      <div className={styles.group} role="group" aria-label={R.kind}>
        {RULER_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={`${styles.tool} ${ruler.kind === kind ? styles.active : ''}`}
            aria-pressed={ruler.kind === kind}
            title={R.kindHints[kind]}
            onClick={() => onKind(kind)}
          >
            {R.kinds[kind]}
          </button>
        ))}
      </div>
      {ruler.kind === 'straight' && (
        <div className={styles.group} role="group" aria-label={R.angle}>
          {RULER_ANGLES.map((a) => (
            <button
              key={a}
              type="button"
              className={`${styles.tool} ${degrees === a ? styles.active : ''}`}
              aria-pressed={degrees === a}
              title={`${R.angles[a]} (${a}°)`}
              onClick={() => onAngle(a)}
            >
              {R.angles[a]}
            </button>
          ))}
        </div>
      )}
      <span className={styles.layer0Direction}>{floating ? R.hintTouch : R.hint}</span>
      <button type="button" className={styles.tool} onClick={onCentre}>
        {R.centre}
      </button>
      <button type="button" className={styles.tool} onClick={onRemove}>
        {R.remove}
      </button>
    </div>
  );
}
