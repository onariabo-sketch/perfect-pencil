import { useState, type FormEvent } from 'react';
import { MAX_PROJECT_NAME_LENGTH, normalizeProjectName, type Project } from '../../core/project';
import { t } from '../../i18n';
import { fill, formatDateTime } from '../../i18n/format';
import styles from './Library.module.css';

interface Props {
  project: Project;
  onOpen: () => void;
  onRename: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onExport: () => void;
}

type Mode = 'view' | 'rename' | 'confirmDelete';

export function ProjectRow({ project, onOpen, onRename, onDelete, onExport }: Props) {
  const [mode, setMode] = useState<Mode>('view');
  const [draft, setDraft] = useState(project.name);

  const startRename = () => {
    setDraft(project.name);
    setMode('rename');
  };

  const saveRename = async (e: FormEvent) => {
    e.preventDefault();
    if (normalizeProjectName(draft) === null) return;
    await onRename(draft);
    setMode('view');
  };

  if (mode === 'rename') {
    return (
      <li className={styles.row}>
        <form className={styles.renameForm} onSubmit={saveRename}>
          <input
            autoFocus
            aria-label={t.library.nameLabel}
            value={draft}
            maxLength={MAX_PROJECT_NAME_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setMode('view')}
          />
          <button type="button" className={styles.button} onClick={() => setMode('view')}>
            {t.library.cancel}
          </button>
          <button
            type="submit"
            className={`${styles.button} ${styles.primary}`}
            disabled={normalizeProjectName(draft) === null}
          >
            {t.library.save}
          </button>
        </form>
      </li>
    );
  }

  return (
    <li className={styles.row}>
      <button type="button" className={styles.openArea} onClick={onOpen}>
        <span className={styles.name}>{project.name}</span>
        <span className={styles.meta}>
          <span className={styles.badge}>{t.disciplines[project.discipline]}</span>
          {fill(t.library.updated, { date: formatDateTime(project.updatedAt) })}
        </span>
      </button>
      {mode === 'confirmDelete' ? (
        <div className={styles.confirm} role="alertdialog" aria-label={t.library.delete}>
          <span>{fill(t.library.deleteConfirm, { name: project.name })}</span>
          <button type="button" className={styles.button} onClick={() => setMode('view')}>
            {t.library.cancel}
          </button>
          <button type="button" className={`${styles.button} ${styles.danger}`} onClick={() => void onDelete()}>
            {t.library.deleteConfirmAction}
          </button>
        </div>
      ) : (
        <div className={styles.rowActions} aria-label={fill(t.library.projectActions, { name: project.name })}>
          <button
            type="button"
            className={styles.button}
            onClick={onExport}
            aria-label={fill(t.backup.exportProjectLabel, { name: project.name })}
          >
            {t.backup.exportProject}
          </button>
          <button type="button" className={styles.button} onClick={startRename}>
            {t.library.rename}
          </button>
          <button type="button" className={styles.button} onClick={() => setMode('confirmDelete')}>
            {t.library.delete}
          </button>
        </div>
      )}
    </li>
  );
}
