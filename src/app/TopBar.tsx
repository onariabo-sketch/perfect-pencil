import type { LayoutMode } from '../core/layout';
import type { Project } from '../core/project';
import { t } from '../i18n';
import { fill } from '../i18n/format';
import { ModeSelector } from './ModeSelector';
import styles from './TopBar.module.css';

interface Props {
  project: Project | null;
  onBack: () => void;
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
  /** Tantō observations to signal discreetly (0 hides the indicator). */
  copilotCount: number;
  onCopilotClick: () => void;
  /** Absent until onboarding is done. */
  onSettings?: () => void;
  settingsOpen: boolean;
}

export function TopBar({ project, onBack, mode, onModeChange, copilotCount, onCopilotClick, onSettings, settingsOpen }: Props) {
  const indicatorLabel =
    copilotCount === 1 ? t.copilot.indicatorOne : fill(t.copilot.indicator, { n: String(copilotCount) });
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
      {copilotCount > 0 && (
        <button
          type="button"
          className={styles.copilot}
          onClick={onCopilotClick}
          aria-label={indicatorLabel}
          title={indicatorLabel}
        >
          <span className={styles.dot} aria-hidden="true" />
          {copilotCount}
        </button>
      )}
      {project && <ModeSelector mode={mode} onChange={onModeChange} />}
      {onSettings && (
        <button
          type="button"
          className={styles.settings}
          onClick={onSettings}
          aria-pressed={settingsOpen}
          aria-label={t.settings.open}
          title={t.settings.open}
        >
          ⚙
        </button>
      )}
    </header>
  );
}
