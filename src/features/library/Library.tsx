import { useState } from 'react';
import type { Discipline, Project } from '../../core/project';
import { t } from '../../i18n';
import { NewProjectForm } from './NewProjectForm';
import { ProjectRow } from './ProjectRow';
import { useProjects } from './useProjects';
import styles from './Library.module.css';

interface Props {
  onOpen: (project: Project) => void;
  /** Preselected discipline for new projects (from the onboarding profile). */
  defaultDiscipline: Discipline;
}

export function Library({ onOpen, defaultDiscipline }: Props) {
  const { projects, status, create, rename, remove, addSamples } = useProjects();
  const [creating, setCreating] = useState(false);

  return (
    <main className={styles.library}>
      <div className={styles.inner}>
        <div className={styles.head}>
          <h1 className={styles.title}>{t.library.title}</h1>
          {!creating && status === 'ready' && (
            <div className={styles.headActions}>
              <button type="button" className={styles.button} onClick={() => void addSamples()}>
                {t.library.addSamples}
              </button>
              <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => setCreating(true)}>
                {t.library.newProject}
              </button>
            </div>
          )}
        </div>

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
            />
          ))}
        </ul>
      </div>
    </main>
  );
}
