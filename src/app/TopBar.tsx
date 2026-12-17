import type { LayoutMode } from '../core/layout';
import type { Project } from '../core/project';
import { SCREENS, type Screen } from '../core/screens';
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
  screen: Screen;
  onScreenChange: (screen: Screen) => void;
}

export function TopBar({
  project,
  onBack,
  mode,
  onModeChange,
  copilotCount,
  onCopilotClick,
  onSettings,
  settingsOpen,
  screen,
  onScreenChange,
}: Props) {
  const screenName = { vault: t.app.screenVault, studio: t.app.screenStudio };
  const screenShort = { vault: t.app.screenVaultShort, studio: t.app.screenStudioShort };
  const indicatorLabel =
    copilotCount === 1 ? t.copilot.indicatorOne : fill(t.copilot.indicator, { n: String(copilotCount) });
  return (
    <header className={styles.bar}>
      <span className={project ? `${styles.brand} ${styles.brandInProject}` : styles.brand}>
        <img className={styles.logo} src={project ? '/favicon.svg' : '/icon-animated.svg'} alt="" />
        {t.app.name}
      </span>
      {project && (
        <>
          <button type="button" className={styles.back} onClick={onBack}>
            ‹ {t.library.back}
          </button>
          <span className={styles.project} title={project.name}>
            {project.name}
          </span>
          <span className={styles.screen}>{t.disciplines[project.discipline]}</span>
          <div className={styles.screens} role="tablist" aria-label={t.app.screensLabel}>
            {SCREENS.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={s === screen}
                className={s === screen ? `${styles.screenTab} ${styles.screenActive}` : styles.screenTab}
                onClick={() => onScreenChange(s)}
                aria-label={screenName[s]}
                title={screenName[s]}
              >
                <span className={styles.full}>{screenName[s]}</span>
                <span className={styles.short}>
                  {screenShort[s]}
                </span>
              </button>
            ))}
          </div>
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
