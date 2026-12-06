import { useState } from 'react';
import { defaultPanelsOpen, type LayoutMode, type PanelsOpen } from '../core/layout';
import type { Project } from '../core/project';
import { isSupportedWidth } from '../core/viewport';
import { useViewportWidth } from '../core/useViewportWidth';
import { Library } from '../features/library/Library';
import { SourceEditor } from '../features/vault/SourceEditor';
import { loadLayoutMode, saveLayoutMode } from '../storage/preferences';
import { TopBar } from './TopBar';
import { UnsupportedDevice } from './UnsupportedDevice';
import { Workspace } from './Workspace';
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
        <Workspace mode={mode} panels={panels} onTogglePanel={togglePanel}>
          <SourceEditor key={project.id} project={project} />
        </Workspace>
      ) : (
        <Library onOpen={setProject} />
      )}
    </div>
  );
}
