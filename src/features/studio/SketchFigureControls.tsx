import type { ReactNode } from 'react';
import type { Favorite } from '../../core/studio/favorites';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import styles from './Studio.module.css';

interface Props {
  /** The page's perspective has been processed. */
  unlocked: boolean;
  /** Most used first. */
  favorites: readonly Favorite[];
  /** The favourite being sketched (its colour is the brush colour). */
  current: Favorite | null;
  fitting: boolean;
  onPick: (f: Favorite) => void;
  onRename: (f: Favorite, name: string) => void;
  onRemove: (f: Favorite) => void;
  onFit: () => void;
  onDone: () => void;
  /** Floating card over the canvas (tablet) instead of a toolbar row. */
  floating?: boolean;
}

const S = t.studio.sketchFit;

/** «Boceto a muñeco»: pick a favourite by its colour, sketch it, and fit its mannequin to the sketch. */
export function SketchFigureControls({ unlocked, favorites, current, fitting, onPick, onRename, onRemove, onFit, onDone, floating }: Props) {
  const done = (
    <button type="button" className={`${styles.tool} ${styles.active}`} onClick={onDone}>
      {S.done}
    </button>
  );
  const shell = (children: ReactNode) => (
    <div
      className={`${floating ? styles.layer0Card : styles.layer0Bar} ${floating ? styles.figureCard : ''}`}
      role="toolbar"
      aria-label={S.label}
      data-canvas-ui
    >
      {children}
    </div>
  );
  if (!unlocked) {
    return shell(
      <>
        <strong>{S.lockedTitle}</strong>
        <span className={styles.layer0Direction}>{S.locked}</span>
        {done}
      </>,
    );
  }
  if (favorites.length === 0) {
    return shell(
      <>
        <span className={styles.layer0Direction}>{S.noFavorites}</span>
        {done}
      </>,
    );
  }
  return shell(
    <>
      <div className={styles.group} role="group" aria-label={S.favorites}>
        <span>{S.favorites}</span>
        {favorites.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`${styles.tool} ${current?.id === f.id ? styles.active : ''}`}
            aria-pressed={current?.id === f.id}
            onClick={() => onPick(f)}
            title={f.name}
          >
            <span className={styles.favoriteDot} style={{ background: f.color }} aria-hidden />
            {f.name}
          </button>
        ))}
      </div>
      {current ? (
        <div className={styles.figureRow}>
          <span>{fill(S.sketching, { name: current.name })}</span>
          <label className={styles.group}>
            <span>{S.rename}</span>
            <input
              key={current.id}
              className={styles.favoriteName}
              defaultValue={current.name}
              maxLength={40}
              onBlur={(e) => e.target.value.trim() !== current.name && onRename(current, e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            />
          </label>
          <button type="button" className={`${styles.tool} ${styles.danger}`} onClick={() => onRemove(current)}>
            {S.remove}
          </button>
        </div>
      ) : null}
      <span className={styles.layer0Direction}>{floating ? `${S.pick} ${S.gestureHint}` : S.pick}</span>
      <button type="button" className={`${styles.tool} ${styles.active}`} onClick={onFit} disabled={fitting} title={S.fitHint}>
        {fitting ? S.fitting : S.fit}
      </button>
      {done}
    </>,
  );
}
