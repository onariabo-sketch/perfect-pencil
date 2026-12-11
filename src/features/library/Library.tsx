import { useRef, useState, type ChangeEvent } from 'react';
import type { Discipline, Project } from '../../core/project';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { NewProjectForm } from './NewProjectForm';
import { ProjectRow } from './ProjectRow';
import { useBackup } from './useBackup';
import { useProjects } from './useProjects';
import styles from './Library.module.css';

interface Props {
  onOpen: (project: Project) => void;
  /** Preselected discipline for new projects (from the onboarding profile). */
  defaultDiscipline: Discipline;
  /** True inside Demo Mode (task 1.6): the entry is hidden and there is no backup reminder. */
  demo: boolean;
  onEnterDemo: () => void;
}

export function Library({ onOpen, defaultDiscipline, demo, onEnterDemo }: Props) {
  const { projects, status, refresh, create, rename, remove, addSamples } = useProjects();
  const backup = useBackup(projects, refresh, demo);
  const [creating, setCreating] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (file) void backup.importFile(file);
  };

  const idle = !creating && status === 'ready' && !backup.busy;

  return (
    <main className={styles.library}>
      <div className={styles.inner}>
        <div className={styles.head}>
          <h1 className={styles.title}>{t.library.title}</h1>
          {idle && (
            <div className={styles.headActions}>
              <button type="button" className={styles.button} onClick={() => fileInput.current?.click()}>
                {t.backup.import}
              </button>
              {projects.length > 0 && (
                <button type="button" className={styles.button} onClick={() => void backup.exportProjects()}>
                  {t.backup.exportAll}
                </button>
              )}
              <button type="button" className={styles.button} onClick={() => void addSamples()}>
                {t.library.addSamples}
              </button>
              <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => setCreating(true)}>
                {t.library.newProject}
              </button>
            </div>
          )}
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className={styles.hiddenInput}
            onChange={onFile}
            tabIndex={-1}
            aria-hidden="true"
          />
        </div>

        {!demo && idle && (
          <div className={styles.demoEntry}>
            <span className={styles.demoHint}>{t.demo.enterHint}</span>
            <button type="button" className={styles.button} onClick={onEnterDemo}>
              {t.demo.enter}
            </button>
          </div>
        )}

        {backup.remind && idle && (
          <div className={styles.reminder} role="status">
            <span>{t.backup.reminder}</span>
            <button type="button" className={styles.button} onClick={backup.snoozeReminder}>
              {t.backup.reminderDismiss}
            </button>
            <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void backup.exportProjects()}>
              {t.backup.exportAll}
            </button>
          </div>
        )}

        {backup.conflict && (
          <div className={styles.conflict} role="alertdialog" aria-label={t.backup.import}>
            <p className={styles.conflictText}>
              {fill(backup.conflict.localName === backup.conflict.name ? t.backup.conflict : t.backup.conflictRenamed, {
                local: backup.conflict.localName,
                name: backup.conflict.name,
              })}
            </p>
            <p className={styles.conflictHint}>{t.backup.conflictHint}</p>
            <div className={styles.formActions}>
              <button type="button" className={styles.button} onClick={() => backup.chooseConflict('skip')}>
                {t.backup.conflictSkip}
              </button>
              <button type="button" className={`${styles.button} ${styles.danger}`} onClick={() => backup.chooseConflict('replace')}>
                {t.backup.conflictReplace}
              </button>
              <button
                type="button"
                className={`${styles.button} ${styles.primary}`}
                autoFocus
                onClick={() => backup.chooseConflict('copy')}
              >
                {t.backup.conflictCopy}
              </button>
            </div>
          </div>
        )}

        {backup.notice && (
          <div
            className={`${styles.notice} ${backup.notice.kind === 'error' ? styles.noticeError : ''}`}
            role={backup.notice.kind === 'error' ? 'alert' : 'status'}
          >
            <span>{backup.notice.text}</span>
            <button type="button" className={styles.subtle} onClick={backup.clearNotice} aria-label={t.library.cancel}>
              ×
            </button>
          </div>
        )}

        {creating && (
          <NewProjectForm
            defaultDiscipline={defaultDiscipline}
            onCancel={() => setCreating(false)}
            onCreate={async (input) => {
              const project = await create(input);
              setCreating(false);
              onOpen(project);
            }}
          />
        )}

        {status === 'error' && <p className={styles.error}>{t.library.loadError}</p>}

        {status === 'ready' && projects.length === 0 && !creating && (
          <p className={styles.empty}>{t.library.empty}</p>
        )}

        <ul className={styles.list}>
          {projects.map((p) => (
            <ProjectRow
              key={p.id}
              project={p}
              onOpen={() => onOpen(p)}
              onRename={(name) => rename(p.id, name)}
              onDelete={() => remove(p.id)}
              onExport={() => void backup.exportProjects([p.id])}
            />
          ))}
        </ul>
      </div>
    </main>
  );
}
