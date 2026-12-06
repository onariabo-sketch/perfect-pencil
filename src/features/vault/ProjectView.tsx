import { useEffect, useRef, useState } from 'react';
import { Workspace } from '../../app/Workspace';
import { engineFor } from '../../core/engine';
import type { LayoutMode, PanelsOpen } from '../../core/layout';
import type { Project } from '../../core/project';
import { t } from '../../i18n';
import { NarrativeTree, scrollToNarrativeScene } from '../narrative/NarrativeTree';
import { NarrativeView } from '../narrative/NarrativeView';
import { useNarrative } from '../narrative/useNarrative';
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
  const narrative = useNarrative(project.id);
  const cinematic = engineFor(project.discipline) === 'cinematic';
  const engineStatus = cinematic ? storyboard.status : narrative.status;
  const hasEngineData = cinematic ? storyboard.storyboard !== undefined : narrative.narrative !== undefined;
  const [tab, setTab] = useState<ViewTab>('text');

  // Open on the engine view when the project already has cards.
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current || engineStatus === 'loading') return;
    decided.current = true;
    if (hasEngineData) setTab('engine');
  }, [engineStatus, hasEngineData]);

  const selectScene = (sceneId: string) => {
    setTab('engine');
    requestAnimationFrame(() => (cinematic ? scrollToScene(sceneId) : scrollToNarrativeScene(sceneId)));
  };

  const tabs = (
    <ViewTabs value={tab} onChange={setTab} engineLabel={cinematic ? t.storyboard.tabs.shots : t.narrative.tab} />
  );

  const engineView = cinematic ? (
    <StoryboardView state={storyboard} sourceText={source.text} tabs={tabs} />
  ) : (
    <NarrativeView state={narrative} sourceText={source.text} tabs={tabs} />
  );

  const tree = cinematic ? (
    <StoryboardTree storyboard={storyboard.storyboard} onSelectScene={selectScene} />
  ) : (
    <NarrativeTree narrative={narrative.narrative} onSelectScene={selectScene} />
  );

  return (
    <Workspace mode={mode} panels={panels} onTogglePanel={onTogglePanel} left={tree}>
      {tab === 'engine' ? engineView : <SourceEditor project={project} source={source} tabs={tabs} />}
    </Workspace>
  );
}
