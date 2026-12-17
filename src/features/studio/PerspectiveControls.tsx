import type { Perspective } from '../../core/studio/perspective';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import styles from './Studio.module.css';

interface Props {
  /** What the guides on the perspective layer show right now. */
  current: { perspective: Perspective; guides: number } | null;
  hasGrid: boolean;
  snap: boolean;
  onDetect: () => void;
  onClear: () => void;
  onSnap: (on: boolean) => void;
  /** Floating card over the canvas (tablet) instead of a toolbar row. */
  floating?: boolean;
}

const P = t.studio.perspective;

/** Perspective assistant: detect the perspective from the guides, draw or remove the grid, and line snapping. */
export function PerspectiveControls({ current, hasGrid, snap, onDetect, onClear, onSnap, floating }: Props) {
  return (
    <div className={floating ? styles.layer0Card : styles.layer0Bar} role="toolbar" aria-label={P.label} data-canvas-ui>
      <span className={styles.layer0Direction}>{P.hint}</span>
      <span className={styles.layer0Value}>
        {current ? fill(P.current, { kind: P.kinds[current.perspective.kind], n: String(current.guides) }) : P.none}
      </span>
      <button type="button" className={`${styles.tool} ${styles.active}`} onClick={onDetect}>
        {P.detect}
      </button>
      <button type="button" className={styles.tool} onClick={onClear} disabled={!hasGrid}>
        {P.clear}
      </button>
      <label className={styles.group} title={P.snapHint}>
        <input type="checkbox" checked={snap} onChange={(e) => onSnap(e.target.checked)} />
        <span>{P.snap}</span>
      </label>
    </div>
  );
}
