import { useCallback, useState } from 'react';
import type { Register } from '../core/copilot/types';
import { defaultPanelsOpen, usesDrawers, type LayoutMode, type PanelsOpen } from '../core/layout';
import type { Project } from '../core/project';
import { isSupportedWidth } from '../core/viewport';
import { useViewportWidth } from '../core/useViewportWidth';
import { Library } from '../features/library/Library';
import { Onboarding } from '../features/onboarding/Onboarding';
import { toStored, type Answers, type StoredProfile } from '../core/onboarding/profile';
import { ProjectView } from '../features/vault/ProjectView';
import {
  loadLayoutMode,
  loadProfile,
  loadRegister,
  saveLayoutMode,
  saveProfile,
  saveRegister,
} from '../storage/preferences';
import { TopBar } from './TopBar';
import { UnsupportedDevice } from './UnsupportedDevice';
import styles from './App.module.css';

export function App() {
  const width = useViewportWidth();
  const [project, setProject] = useState<Project | null>(null);
  const [mode, setMode] = useState<LayoutMode>(loadLayoutMode);
  const [panels, setPanels] = useState<PanelsOpen>(() => defaultPanelsOpen(mode));
  const [register, setRegister] = useState<Register>(loadRegister);
  const [profile, setProfile] = useState<StoredProfile | null>(loadProfile);
  const [copilotCount, setCopilotCount] = useState(0);
  const onCopilotCount = useCallback((n: number) => setCopilotCount(n), []);

  const changeRegister = (next: Register) => {
    setRegister(next);
    saveRegister(next);
  };

  const changeMode = (next: LayoutMode) => {
    setMode(next);
    setPanels(defaultPanelsOpen(next));
    saveLayoutMode(next);
  };

  const acceptProfile = (answers: Answers) => {
    const stored = toStored(answers);
    saveProfile(stored);
    setProfile(stored);
    changeMode(answers.hardware);
    changeRegister(answers.register);
  };

  const togglePanel = (side: keyof PanelsOpen) =>
    setPanels((p) => ({ ...p, [side]: !p[side] }));

  if (!isSupportedWidth(width)) {
    return <UnsupportedDevice />;
  }

  return (
    <div className={styles.shell}>
      <TopBar
        project={project}
        onBack={() => setProject(null)}
        mode={mode}
        onModeChange={changeMode}
        copilotCount={project && (usesDrawers(mode) || !panels.right) ? copilotCount : 0}
        onCopilotClick={() => !panels.right && togglePanel('right')}
      />
      {!profile ? (
        <Onboarding onAccept={acceptProfile} />
      ) : project ? (
        <ProjectView
          key={project.id}
          project={project}
          mode={mode}
          panels={panels}
          onTogglePanel={togglePanel}
          register={register}
          onRegisterChange={changeRegister}
          onCopilotCount={onCopilotCount}
        />
      ) : (
        <Library onOpen={setProject} defaultDiscipline={profile.discipline} />
      )}
    </div>
  );
}
