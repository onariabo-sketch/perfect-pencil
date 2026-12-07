import { useRef } from 'react';
import type { NarrativeScene } from '../../core/narrative/types';
import { DEFAULT_GUTTER, MAX_GUTTER, type PanelShape, type ReadingDirection } from '../../core/studio/panels';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import styles from './Studio.module.css';

interface Props {
  gutter: number | undefined;
  direction: ReadingDirection;
  selected: PanelShape | undefined;
  scenes: readonly NarrativeScene[];
  /** `key` groups one slider drag into a single undo step. */
  onGutter: (gutter: number, key: string) => void;
  onScene: (sceneId: string | undefined) => void;
  onRemove: () => void;
  /** Floating card over the canvas (tablet) instead of a toolbar row. */
  floating?: boolean;
}

export const sceneLabel = (scenes: readonly NarrativeScene[], sceneId: string | undefined): string | undefined => {
  const i = scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) return undefined;
  const title = scenes[i]!.title.trim();
  return fill(t.studio.layer0.sceneOption, {
    n: String(i + 1),
    title: title || fill(t.studio.layer0.untitledScene, { n: String(i + 1) }),
  });
};

/** Capa Cero: gutter width, and the selected panel's scene and removal. */
export function Layer0Controls({ gutter, direction, selected, scenes, onGutter, onScene, onRemove, floating }: Props) {
  const session = useRef(0);
  const key = () => `gutter-${session.current}`;
  const newSession = () => {
    session.current += 1;
  };
  const value = gutter ?? DEFAULT_GUTTER;

  return (
    <div
      className={floating ? styles.layer0Card : styles.layer0Bar}
      role="toolbar"
      aria-label={t.studio.layer0.label}
      data-canvas-ui
    >
      <span className={styles.layer0Direction}>{direction === 'rtl' ? t.studio.layer0.rtl : t.studio.layer0.ltr}</span>
      <label className={styles.group}>
        <span>{t.studio.layer0.gutter}</span>
        <input
          type="range"
          className={styles.slider}
          min={0}
          max={MAX_GUTTER}
          step={2}
          value={value}
          disabled={gutter === undefined}
          onPointerDown={newSession}
          onKeyDown={newSession}
          onChange={(e) => onGutter(Number(e.target.value), key())}
        />
        <span className={styles.layer0Value}>{fill(t.studio.layer0.gutterValue, { n: String(value) })}</span>
      </label>
      {selected ? (
        <div className={styles.group}>
          <strong>{fill(t.studio.layer0.panel, { n: String(selected.number) })}</strong>
          {scenes.length > 0 ? (
            <label className={styles.group}>
              <span>{t.studio.layer0.scene}</span>
              <select
                className={styles.select}
                value={selected.sceneId ?? ''}
                onChange={(e) => onScene(e.target.value || undefined)}
              >
                <option value="">{t.studio.layer0.noScene}</option>
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {sceneLabel(scenes, s.id)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className={styles.muted}>{t.studio.layer0.noScenes}</span>
          )}
          <button type="button" className={`${styles.tool} ${styles.danger}`} onClick={onRemove}>
            {t.studio.layer0.remove}
          </button>
        </div>
      ) : (
        <span className={styles.muted}>{t.studio.layer0.noPanel}</span>
      )}
    </div>
  );
}
