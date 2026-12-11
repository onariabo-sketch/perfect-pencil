import { useEffect, useState } from 'react';
import type { SheetContext, SheetTarget } from '../../core/studio/sheets';
import { templateSize, type PageTemplateId } from '../../core/studio/templates';
import { emptyDrawing } from '../../core/studio/types';
import { t } from '../../i18n';
import { fill, formatSeconds } from '../../i18n/format';
import { projectRepo } from '../../storage/projects';
import styles from './SceneContext.module.css';

interface Props {
  projectId: string;
  target: SheetTarget;
  /** Format of the sheet if it is marked before anything is saved. */
  template: PageTemplateId;
  /** Undefined when the scene or shot was deleted in the Vault. */
  context: SheetContext | undefined;
  /** The sheet has strokes (only then can it be marked as inked). */
  drawn: boolean;
  onBack: () => void;
}

/** Strip above a scene or shot sheet: what is being drawn, the "inked" mark and the way back. */
export function SceneContext({ projectId, target, template, context, drawn, onBack }: Props) {
  const [inked, setInked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    projectRepo.getSheet(projectId, target).then((s) => !cancelled && setInked(s?.inked ?? false));
    return () => {
      cancelled = true;
    };
  }, [projectId, target]);

  const toggle = () => {
    const next = !inked;
    setInked(next);
    void projectRepo.setInked(projectId, target, next, emptyDrawing(fill(t.studio.layers.defaultName, { n: '1' }), templateSize(template)));
  };

  return (
    <section className={styles.strip} aria-label={t.studio.sheet.context} data-canvas-ui>
      <button type="button" className={styles.back} onClick={onBack}>
        {t.studio.sheet.back}
      </button>
      <div className={styles.body}>{context ? <Details context={context} /> : <p>{t.studio.sheet.missing}</p>}</div>
      <label className={styles.inked} title={t.studio.sheet.inkedHint}>
        <input type="checkbox" checked={inked && drawn} disabled={!drawn} onChange={toggle} />
        <span>{t.studio.sheet.inked}</span>
      </label>
    </section>
  );
}

function Details({ context }: { context: SheetContext }) {
  if (context.kind === 'scene') {
    return (
      <>
        <p className={styles.title}>
          {fill(t.studio.sheet.sceneTitle, { n: String(context.number), title: context.title })}
          <span className={styles.tension}>{fill(t.studio.sheet.tension, { n: String(context.tension) })}</span>
        </p>
        <p className={styles.text}>{context.summary.trim() || t.studio.sheet.noSummary}</p>
      </>
    );
  }
  const { shot } = context;
  return (
    <>
      <p className={styles.title}>
        {fill(t.studio.sheet.shotTitle, {
          n: context.number,
          type: t.storyboard.shotTypes[shot.shotType],
          camera: t.storyboard.cameras[shot.camera],
          duration: formatSeconds(shot.duration),
        })}
        {context.heading && <span className={styles.heading}>{context.heading}</span>}
      </p>
      {shot.kind === 'dialogue' ? (
        <div className={styles.text}>
          {shot.lines.map((line, i) => (
            <p key={i}>
              <strong>{line.character}</strong>
              {line.parenthetical && <em> ({line.parenthetical})</em>} {line.text}
            </p>
          ))}
        </div>
      ) : (
        <p className={styles.text}>{shot.text.trim() || t.studio.sheet.noSummary}</p>
      )}
    </>
  );
}
