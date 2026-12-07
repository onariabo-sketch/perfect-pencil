import { useEffect, useRef, useState } from 'react';
import type { Observation, Register } from '../../core/copilot/types';
import { Workspace } from '../../app/Workspace';
import { engineFor } from '../../core/engine';
import { usesDrawers, type LayoutMode, type PanelsOpen } from '../../core/layout';
import type { Project } from '../../core/project';
import { t } from '../../i18n';
import { CopilotPanel } from '../copilot/CopilotPanel';
import { useCopilot } from '../copilot/useCopilot';
import { NarrativeTree, scrollToNarrativeScene } from '../narrative/NarrativeTree';
import { NarrativeView } from '../narrative/NarrativeView';
import { useNarrative } from '../narrative/useNarrative';
import { StoryboardTree, scrollToScene } from '../storyboard/StoryboardTree';
import { StoryboardView } from '../storyboard/StoryboardView';
import { GenerationBar } from '../storyboard/GenerationBar';
import { useShotGeneration } from '../storyboard/useShotGeneration';
import { useStoryboard } from '../storyboard/useStoryboard';
import { SourceEditor } from './SourceEditor';
import { ViewTabs, type ViewTab } from './ViewTabs';
import { useSourceText } from './useSourceText';

interface Props {
  project: Project;
  mode: LayoutMode;
  panels: PanelsOpen;
  onTogglePanel: (side: keyof PanelsOpen) => void;
  register: Register;
  onRegisterChange: (register: Register) => void;
  /** Reports how many observations the Tantō has, for the top bar indicator. */
  onCopilotCount: (count: number) => void;
}

const ANCHORS = ['shot-', 'scene-', 'narrative-scene-'];

/** Scrolls to the observation's targets and outlines them briefly. */
function highlightTargets(ids: readonly string[]) {
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#f2c14e';
  const elements = ids
    .map((id) => ANCHORS.map((a) => document.getElementById(a + id)).find(Boolean))
    .filter((el): el is HTMLElement => Boolean(el));
  elements[0]?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  for (const el of elements) {
    el.animate([{ boxShadow: `0 0 0 3px ${accent}` }, { boxShadow: '0 0 0 3px transparent' }], {
      duration: 1600,
      easing: 'ease-out',
    });
  }
}

/** Screen 1 for an open project: source text plus the engine for its discipline. */
export function ProjectView({
  project,
  mode,
  panels,
  onTogglePanel,
  register,
  onRegisterChange,
  onCopilotCount,
}: Props) {
  const source = useSourceText(project.id);
  const storyboard = useStoryboard(project.id);
  const narrative = useNarrative(project.id);
  const cinematic = engineFor(project.discipline) === 'cinematic';
  const engineStatus = cinematic ? storyboard.status : narrative.status;
  const hasEngineData = cinematic ? storyboard.storyboard !== undefined : narrative.narrative !== undefined;
  const [tab, setTab] = useState<ViewTab>('text');
  const gen = useShotGeneration(storyboard, source.text);
  const copilot = useCopilot({ project, storyboard: storyboard.storyboard, narrative: narrative.narrative });
  const visibleCount = copilot.observations.length;

  useEffect(() => onCopilotCount(visibleCount), [visibleCount, onCopilotCount]);
  useEffect(() => () => onCopilotCount(0), [onCopilotCount]);

  const goTo = (obs: Observation) => {
    copilot.engage();
    setTab('engine');
    if (usesDrawers(mode) && panels.right) onTogglePanel('right');
    requestAnimationFrame(() => requestAnimationFrame(() => highlightTargets(obs.targetIds)));
  };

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
    <StoryboardView state={storyboard} sourceText={source.text} tabs={tabs} gen={gen} />
  ) : (
    <NarrativeView state={narrative} sourceText={source.text} tabs={tabs} />
  );

  const tree = cinematic ? (
    <StoryboardTree storyboard={storyboard.storyboard} onSelectScene={selectScene} />
  ) : (
    <NarrativeTree narrative={narrative.narrative} onSelectScene={selectScene} />
  );

  return (
    <Workspace
      mode={mode}
      panels={panels}
      onTogglePanel={onTogglePanel}
      left={tree}
      right={
        <CopilotPanel copilot={copilot} register={register} onRegisterChange={onRegisterChange} onGoTo={goTo} />
      }
    >
      {tab === 'engine' ? (
        engineView
      ) : (
        <SourceEditor
          project={project}
          source={source}
          tabs={tabs}
          onBulkText={cinematic ? gen.onBulkText : undefined}
          notices={cinematic ? <GenerationBar gen={gen} onShowShots={() => setTab('engine')} /> : undefined}
        />
      )}
    </Workspace>
  );
}
