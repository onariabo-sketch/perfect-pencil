import type { LayoutMode } from '../core/layout';
import type { Project } from '../core/project';
import { SCREENS, type Screen } from '../core/screens';
import { t } from '../i18n';
import { fill } from '../i18n/format';
import { nextTheme, THEME_ICON, type ThemeChoice } from '../core/ui/theme';
import { Glyph } from '../ui/Glyph';
import { ModeSelector } from './ModeSelector';
import { useTheme } from './theme';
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
  theme: ThemeChoice;
  onThemeChange: (theme: ThemeChoice) => void;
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
  theme,
  onThemeChange,
}: Props) {
  const icon = THEME_ICON[useTheme()];
  const screenName = { vault: t.app.screenVault, studio: t.app.screenStudio };
  const screenShort = { vault: t.app.screenVaultShort, studio: t.app.screenStudioShort };
  const indicatorLabel =
    copilotCount === 1 ? t.copilot.indicatorOne : fill(t.copilot.indicator, { n: String(copilotCount) });
  return (
    <header className={styles.bar}>
      <span className={project ? `${styles.brand} ${styles.brandInProject}` : styles.brand}>
        <img className={styles.logo} src={project ? icon.still : icon.animated} alt="" />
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
      <button
        type="button"
        className={styles.settings}
        onClick={() => onThemeChange(nextTheme(theme))}
        aria-label={`${t.theme.label}: ${t.theme.choices[theme]}`}
        data-tip={`${t.theme.label}: ${t.theme.choices[theme]}. ${t.theme.cycleHint}`}
      >
        <Glyph name={theme === 'auto' ? 'themeAuto' : theme === 'day' ? 'themeDay' : 'themeNight'} />
      </button>
      {onSettings && (
        <button
          type="button"
          className={styles.settings}
          onClick={onSettings}
          aria-pressed={settingsOpen}
          aria-label={t.settings.open}
          data-tip={t.settings.open}
        >
          <Glyph name="settings" />
        </button>
      )}
    </header>
  );
}
