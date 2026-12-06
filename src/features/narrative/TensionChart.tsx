import { tensionPath, xForSlot, yForTension } from '../../core/narrative/chart';
import { TEMPLATES, expectedSlot } from '../../core/narrative/templates';
import type { Narrative } from '../../core/narrative/types';
import { t } from '../../i18n';
import { beatName } from './beatName';
import { CHART_HEIGHT, geometry as g, trackWidth } from './layout';
import styles from './Narrative.module.css';

/** Tension curve aligned with the scene cards, with the template's expected beats. */
export function TensionChart({ narrative }: { narrative: Narrative }) {
  const n = narrative.scenes.length;
  const width = trackWidth(n);
  const beats = TEMPLATES[narrative.templateId].beats;
  const bottom = g.top + g.height;
  const xAt = (pos: number) => xForSlot(expectedSlot(pos, n), g);

  return (
    <svg
      className={styles.chart}
      width={width}
      height={CHART_HEIGHT}
      viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
      role="img"
      aria-label={t.narrative.chartLabel}
    >
      {[0, 5, 10].map((v) => (
        <g key={v}>
          <line className={styles.grid} x1={0} x2={width} y1={yForTension(v, g)} y2={yForTension(v, g)} />
          <text className={styles.axis} x={4} y={yForTension(v, g) - 3}>
            {v}
          </text>
        </g>
      ))}

      {beats.map((beat) =>
        beat.range ? (
          <rect
            key={`${beat.id}-range`}
            className={styles.range}
            x={xAt(beat.range[0])}
            width={Math.max(0, xAt(beat.range[1]) - xAt(beat.range[0]))}
            y={g.top}
            height={g.height}
          />
        ) : null,
      )}

      {beats.map((beat) => {
        const x = xAt(beat.position);
        const done = narrative.scenes.some((s) => s.beatId === beat.id);
        return (
          <g key={beat.id} className={done ? styles.beatDone : styles.beat}>
            <line x1={x} x2={x} y1={g.top} y2={bottom} />
            <text x={x + 4} y={g.top + 2} transform={`rotate(90 ${x + 4} ${g.top + 2})`}>
              {beatName(narrative.templateId, beat.id)}
            </text>
          </g>
        );
      })}

      {n > 0 && <path className={styles.curve} d={tensionPath(narrative.scenes.map((s) => s.tension), g)} />}
      {narrative.scenes.map((s, i) => (
        <circle
          key={s.id}
          className={s.beatId ? styles.pointBeat : styles.point}
          cx={xForSlot(i, g)}
          cy={yForTension(s.tension, g)}
          r={s.beatId ? 6 : 4.5}
        />
      ))}
    </svg>
  );
}
