import { useEffect, useRef, useState } from 'react';
import { Workspace } from '../../app/Workspace';
import { engineFor } from '../../core/engine';
import type { LayoutMode, PanelsOpen } from '../../core/layout';
import type { Project } from '../../core/project';
import { StoryboardTree, scrollToScene } from '../storyboard/StoryboardTree';
import { StoryboardView } from '../storyboard/StoryboardView';
import { useStoryboard } from '../storyboard/useStoryboard';
import { SourceEditor } from './SourceEditor';
import { ViewTabs, type ViewTab } from './ViewTabs';
import { useSourceText } from './useSourceText';

interface Props {
  project: Project;
  mode: LayoutMode;
  panels: PanelsOpen;
  onTogglePanel: (side: keyof PanelsOpen) => void;
}

/** Screen 1 for an open project: source text plus the engine for its discipline. */
export function ProjectView({ project, mode, panels, onTogglePanel }: Props) {
  const source = useSourceText(project.id);
  const storyboard = useStoryboard(project.id);
  const cinematic = engineFor(project.discipline) === 'cinematic';
  const [tab, setTab] = useState<ViewTab>('text');

  // Open on the shots view when the project already has a storyboard.
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current || storyboard.status === 'loading') return;
    decided.current = true;
    if (cinematic && storyboard.storyboard) setTab('shots');
  }, [cinematic, storyboard.status, storyboard.storyboard]);

  const selectScene = (sceneId: string) => {
    setTab('shots');
    requestAnimationFrame(() => scrollToScene(sceneId));
  };

  const tabs = cinematic ? <ViewTabs value={tab} onChange={setTab} /> : undefined;

  return (
    <Workspace
      mode={mode}
      panels={panels}
      onTogglePanel={onTogglePanel}
      left={cinematic ? <StoryboardTree storyboard={storyboard.storyboard} onSelectScene={selectScene} /> : undefined}
    >
      {cinematic && tab === 'shots' ? (
        <StoryboardView state={storyboard} sourceText={source.text} tabs={tabs} />
      ) : (
        <SourceEditor project={project} source={source} tabs={tabs} />
      )}
    </Workspace>
  );
}
