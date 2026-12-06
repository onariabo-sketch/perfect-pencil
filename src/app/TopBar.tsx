import type { LayoutMode } from '../core/layout';
import type { Project } from '../core/project';
import { t } from '../i18n';
import { ModeSelector } from './ModeSelector';
import styles from './TopBar.module.css';

interface Props {
  project: Project | null;
  onBack: () => void;
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
}

export function TopBar({ project, onBack, mode, onModeChange }: Props) {
  return (
    <header className={styles.bar}>
      <span className={styles.brand}>{t.app.name}</span>
      {project && (
        <>
          <button type="button" className={styles.back} onClick={onBack}>
            ‹ {t.library.back}
          </button>
          <span className={styles.project} title={project.name}>
            {project.name}
          </span>
          <span className={styles.screen}>
            {t.disciplines[project.discipline]} · {t.app.screenVault}
          </span>
        </>
      )}
      <div className={styles.spacer} />
      {project && <ModeSelector mode={mode} onChange={onModeChange} />}
    </header>
  );
}
