import { useState, type FormEvent } from 'react';
import { DISCIPLINES, MAX_PROJECT_NAME_LENGTH, normalizeProjectName, type Discipline } from '../../core/project';
import { t } from '../../i18n';
import type { NewProject } from '../../storage/projects';
import styles from './Library.module.css';

interface Props {
  onCreate: (input: NewProject) => Promise<void>;
  onCancel: () => void;
  defaultDiscipline: Discipline;
}

export function NewProjectForm({ onCreate, onCancel, defaultDiscipline }: Props) {
  const [name, setName] = useState('');
  const [discipline, setDiscipline] = useState<Discipline>(defaultDiscipline);
  const valid = normalizeProjectName(name) !== null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (valid) await onCreate({ name, discipline });
  };

  return (
    <form className={styles.newForm} onSubmit={submit}>
      <label className={styles.field}>
        <span>{t.library.nameLabel}</span>
        <input
          autoFocus
          value={name}
          maxLength={MAX_PROJECT_NAME_LENGTH}
          placeholder={t.library.namePlaceholder}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && onCancel()}
        />
      </label>
      <label className={styles.field}>
        <span>{t.library.disciplineLabel}</span>
        <select value={discipline} onChange={(e) => setDiscipline(e.target.value as Discipline)}>
          {DISCIPLINES.map((d) => (
            <option key={d} value={d}>
              {t.disciplines[d]}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.formActions}>
        <button type="button" className={styles.button} onClick={onCancel}>
          {t.library.cancel}
        </button>
        <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={!valid}>
          {t.library.create}
        </button>
      </div>
    </form>
  );
}
