import { useState } from 'react';
import { defaultPanelsOpen, type LayoutMode, type PanelsOpen } from '../core/layout';
import type { Project } from '../core/project';
import { isSupportedWidth } from '../core/viewport';
import { useViewportWidth } from '../core/useViewportWidth';
import { Library } from '../features/library/Library';
import { ProjectView } from '../features/vault/ProjectView';
import { loadLayoutMode, saveLayoutMode } from '../storage/preferences';
import { TopBar } from './TopBar';
import { UnsupportedDevice } from './UnsupportedDevice';
import styles from './App.module.css';

export function App() {
  const width = useViewportWidth();
  const [project, setProject] = useState<Project | null>(null);
  const [mode, setMode] = useState<LayoutMode>(loadLayoutMode);
  const [panels, setPanels] = useState<PanelsOpen>(() => defaultPanelsOpen(mode));

  const changeMode = (next: LayoutMode) => {
    setMode(next);
    setPanels(defaultPanelsOpen(next));
    saveLayoutMode(next);
  };

  const togglePanel = (side: keyof PanelsOpen) =>
    setPanels((p) => ({ ...p, [side]: !p[side] }));

  if (!isSupportedWidth(width)) {
    return <UnsupportedDevice />;
  }

  return (
    <div className={styles.shell}>
      <TopBar project={project} onBack={() => setProject(null)} mode={mode} onModeChange={changeMode} />
      {project ? (
        <ProjectView key={project.id} project={project} mode={mode} panels={panels} onTogglePanel={togglePanel} />
      ) : (
        <Library onOpen={setProject} />
      )}
    </div>
  );
}
