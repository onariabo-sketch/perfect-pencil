import { useRef } from 'react';
import {
  BODY_IDS,
  BONE_FRAMES,
  MAX_HEIGHT,
  MAX_SCALE,
  MIN_SCALE,
  MIN_HEIGHT,
  POSE_IDS,
  POSES,
  SILHOUETTES,
  SOMATOTYPES,
  bmiOf,
  flipFigure,
  mirrorPose,
  weightRange,
  type BodyId,
  type Figure,
} from '../../core/studio/mannequin';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import styles from './Studio.module.css';

interface Props {
  /** The figure being edited, or none (then only the library shows). */
  figure: Figure | null;
  /** The figure's default size on this page, for the «Tamaño» percentage. */
  baseScale: number;
  canAdd: boolean;
  onAdd: (body: BodyId) => void;
  /** `key` groups one slider drag into a single undo step (null: its own step). */
  onChange: (next: Figure, key: string | null) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  /** Saves the figure's body among the favourites, for «Boceto a muñeco». */
  onFavorite: () => void;
  /** Back to drawing. */
  onDone: () => void;
  /** Floating card over the canvas (tablet) instead of a toolbar row. */
  floating?: boolean;
}

const M = t.studio.mannequin;

/** 3D mannequins: the library, and the body, pose and view of the selected figure. */
export function MannequinControls({ figure, baseScale, canAdd, onAdd, onChange, onDuplicate, onRemove, onFavorite, onDone, floating }: Props) {
  const session = useRef(0);
  const newSession = () => {
    session.current += 1;
  };
  const key = (what: string) => `figure-${what}-${session.current}`;
  const slider = (
    what: string,
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    shown: string,
    set: (n: number) => Figure,
  ) => (
    <label className={styles.group}>
      <span>{label}</span>
      <input
        type="range"
        className={styles.slider}
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={newSession}
        onKeyDown={newSession}
        onChange={(e) => onChange(set(Number(e.target.value)), key(what))}
      />
      <span className={styles.layer0Value}>{shown}</span>
    </label>
  );
  const choice = <T extends string>(label: string, values: readonly T[], current: T, names: Record<T, string>, set: (v: T) => Figure, hints?: Record<T, string>) => (
    <div className={styles.group} role="group" aria-label={label}>
      <span>{label}</span>
      {values.map((v) => (
        <button
          key={v}
          type="button"
          className={`${styles.tool} ${current === v ? styles.active : ''}`}
          aria-pressed={current === v}
          title={hints?.[v]}
          onClick={() => current !== v && onChange(set(v), null)}
        >
          {names[v]}
        </button>
      ))}
    </div>
  );

  const library = (
    <div className={styles.group} role="group" aria-label={M.library}>
      <span>{M.library}</span>
      {BODY_IDS.map((b) => (
        <button key={b} type="button" className={styles.tool} disabled={!canAdd} onClick={() => onAdd(b)}>
          {M.bodies[b]}
        </button>
      ))}
    </div>
  );

  return (
    <div
      className={`${floating ? styles.layer0Card : styles.layer0Bar} ${floating ? styles.figureCard : ''}`}
      role="toolbar"
      aria-label={M.label}
      data-canvas-ui
    >
      {library}
      {!figure ? (
        <span className={styles.layer0Direction}>{M.pickHint}</span>
      ) : (
        <>
          <div className={styles.figureRow}>
            {slider('height', M.height, figure.height, MIN_HEIGHT, MAX_HEIGHT, 1, fill(M.heightValue, { n: String(figure.height) }), (n) => {
              const [lo, hi] = weightRange(n);
              return { ...figure, height: n, weight: Math.min(hi, Math.max(lo, figure.weight)) };
            })}
            {(() => {
              const [lo, hi] = weightRange(figure.height);
              return slider('weight', M.weight, figure.weight, lo, hi, 1, fill(M.weightValue, { n: String(figure.weight), bmi: String(bmiOf(figure)) }), (n) => ({ ...figure, weight: n }));
            })()}
          </div>
          <div className={styles.figureRow}>
            {choice(M.somatotype, SOMATOTYPES, figure.somatotype, M.somatotypes, (v) => ({ ...figure, somatotype: v }), M.somatotypeHints)}
            {choice(M.frame, BONE_FRAMES, figure.frame, M.frames, (v) => ({ ...figure, frame: v }))}
            {choice(M.silhouette, SILHOUETTES, figure.silhouette, M.silhouettes, (v) => ({ ...figure, silhouette: v }))}
          </div>
          <div className={styles.group} role="group" aria-label={M.pose}>
            <span>{M.pose}</span>
            {POSE_IDS.map((p) => (
              <button key={p} type="button" className={styles.tool} onClick={() => onChange({ ...figure, pose: { ...POSES[p] } }, null)}>
                {M.poses[p]}
              </button>
            ))}
            <button type="button" className={styles.tool} onClick={() => onChange({ ...figure, pose: mirrorPose(figure.pose) }, null)}>
              {M.mirror}
            </button>
            <button type="button" className={styles.tool} title={M.flipHint} onClick={() => onChange(flipFigure(figure), null)}>
              {M.flip}
            </button>
          </div>
          <div className={styles.figureRow}>
            {slider('yaw', M.turn, figure.yaw, -180, 180, 1, fill(M.degrees, { n: String(Math.round(figure.yaw)) }), (n) => ({ ...figure, yaw: n }))}
            {slider('pitch', M.tilt, figure.pitch, -60, 60, 1, fill(M.degrees, { n: String(Math.round(figure.pitch)) }), (n) => ({ ...figure, pitch: n }))}
            {(() => {
              const pct = Math.round((figure.scale / baseScale) * 100);
              return slider('scale', M.size, Math.min(250, Math.max(10, pct)), 10, 250, 1, fill(M.percent, { n: String(pct) }), (n) => {
                // Grows or shrinks around the hips, so the figure stays put.
                return { ...figure, scale: Math.min(MAX_SCALE, Math.max(MIN_SCALE, (baseScale * n) / 100)) };
              });
            })()}
          </div>
          <span className={styles.layer0Direction}>{floating ? M.hintTouch : M.hint}</span>
          <div className={styles.group}>
            <button type="button" className={styles.tool} disabled={!canAdd} onClick={onDuplicate}>
              {M.duplicate}
            </button>
            <button type="button" className={styles.tool} onClick={onFavorite} title={M.favoriteHint}>
              ★ {M.favorite}
            </button>
            <button type="button" className={`${styles.tool} ${styles.danger}`} onClick={onRemove}>
              {M.remove}
            </button>
          </div>
        </>
      )}
      <button type="button" className={`${styles.tool} ${styles.active}`} onClick={onDone} title={M.doneHint}>
        {M.done}
      </button>
    </div>
  );
}
