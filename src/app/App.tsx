import { useCallback, useEffect, useState } from 'react';
import { withFirstLaunch } from '../core/backup/reminder';
import { requestPersistence } from '../storage/persistence';
import type { Register } from '../core/copilot/types';
import { defaultPanelsOpen, usesDrawers, type LayoutMode, type PanelsOpen } from '../core/layout';
import type { Project } from '../core/project';
import type { Screen } from '../core/screens';
import { isSupportedWidth } from '../core/viewport';
import { useViewportWidth } from '../core/useViewportWidth';
import { Library } from '../features/library/Library';
import { Onboarding } from '../features/onboarding/Onboarding';
import { Settings } from '../features/onboarding/Settings';
import { toStored, type Answers, type StoredProfile } from '../core/onboarding/profile';
import { ProjectView } from '../features/vault/ProjectView';
import {
  loadBackupState,
  loadLayoutMode,
  loadProfile,
  loadRegister,
  saveBackupState,
  saveLayoutMode,
  saveProfile,
  saveRegister,
} from '../storage/preferences';
import { seedSamplesIfEmpty } from '../storage/samples';
import { TopBar } from './TopBar';
import { UnsupportedDevice } from './UnsupportedDevice';
import styles from './App.module.css';

export function App() {
  const width = useViewportWidth();
  const [project, setProject] = useState<Project | null>(null);
  const [screen, setScreen] = useState<Screen>('vault');
  const [mode, setMode] = useState<LayoutMode>(loadLayoutMode);
  const [panels, setPanels] = useState<PanelsOpen>(() => defaultPanelsOpen(mode));
  const [register, setRegister] = useState<Register>(loadRegister);
  const [profile, setProfile] = useState<StoredProfile | null>(loadProfile);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copilotCount, setCopilotCount] = useState(0);
  const onCopilotCount = useCallback((n: number) => setCopilotCount(n), []);

  // Once onboarding is done: start the export-reminder count and ask the
  // browser, a single time, to keep our data under storage pressure.
  const onboarded = profile !== null;
  useEffect(() => {
    if (!onboarded) return;
    const state = withFirstLaunch(loadBackupState(), Date.now());
    if (state.persistRequested) {
      saveBackupState(state);
      return;
    }
    saveBackupState({ ...state, persistRequested: true });
    void requestPersistence();
  }, [onboarded]);

  const changeRegister = (next: Register) => {
    setRegister(next);
    saveRegister(next);
  };

  const changeMode = (next: LayoutMode) => {
    setMode(next);
    setPanels(defaultPanelsOpen(next));
    saveLayoutMode(next);
  };

  /** Applies onboarding or settings answers; each value is saved right away. */
  const applyAnswers = (answers: Answers) => {
    const stored = toStored(answers);
    saveProfile(stored);
    setProfile(stored);
    if (answers.hardware !== mode) changeMode(answers.hardware);
    if (answers.register !== register) changeRegister(answers.register);
  };

  /** First launch: example projects go into the empty library before it opens. */
  const acceptOnboarding = async (answers: Answers) => {
    try {
      await seedSamplesIfEmpty();
    } catch {
      // Without storage the library shows its own error.
    }
    applyAnswers(answers);
  };

  const togglePanel = (side: keyof PanelsOpen) => setPanels((p) => ({ ...p, [side]: !p[side] }));

  if (!isSupportedWidth(width)) {
    return <UnsupportedDevice />;
  }

  return (
    <div className={styles.shell}>
      <TopBar
        project={project}
        onBack={() => {
          setProject(null);
          setSettingsOpen(false);
        }}
        mode={mode}
        onModeChange={changeMode}
        copilotCount={project && !settingsOpen && (usesDrawers(mode) || !panels.right) ? copilotCount : 0}
        onCopilotClick={() => !panels.right && togglePanel('right')}
        onSettings={profile ? () => setSettingsOpen((o) => !o) : undefined}
        settingsOpen={settingsOpen}
        screen={screen}
        onScreenChange={(s) => {
          setScreen(s);
          setSettingsOpen(false);
        }}
      />
      {profile && settingsOpen && (
        <Settings
          answers={{ ...profile, hardware: mode, register }}
          onChange={applyAnswers}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {!profile ? (
        <Onboarding onAccept={(answers) => void acceptOnboarding(answers)} />
      ) : project ? (
        // Kept mounted under Settings so the undo history survives a visit.
        <div className={settingsOpen ? styles.hidden : styles.contents}>
          <ProjectView
            key={project.id}
            project={project}
            mode={mode}
            panels={panels}
            onTogglePanel={togglePanel}
            register={register}
            onRegisterChange={changeRegister}
            onCopilotCount={onCopilotCount}
            onProjectChange={setProject}
            screen={screen}
            onScreenChange={setScreen}
          />
        </div>
      ) : settingsOpen ? null : (
        <Library
          onOpen={(p) => {
            setScreen('vault');
            setProject(p);
          }}
          defaultDiscipline={profile.discipline}
        />
      )}
    </div>
  );
}
