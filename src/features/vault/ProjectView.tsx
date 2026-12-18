import { useEffect, useRef, useState } from 'react';
import type { Observation, Register } from '../../core/copilot/types';
import { Workspace } from '../../app/Workspace';
import { engineFor } from '../../core/engine';
import { usesDrawers, type LayoutMode, type PanelsOpen } from '../../core/layout';
import type { Discipline, Project } from '../../core/project';
import type { Screen } from '../../core/screens';
import { sheetContext, sheetKey, type SceneSheets, type SheetTarget } from '../../core/studio/sheets';
import { StudioView } from '../studio/StudioView';
import { defaultTemplate, templateSize } from '../../core/studio/templates';
import { defaultLocale, t, type Locale } from '../../i18n';
import { loadProfile } from '../../storage/preferences';
import { CopilotPanel } from '../copilot/CopilotPanel';
import { useCopilot } from '../copilot/useCopilot';
import { NarrativeTree, scrollToNarrativeScene } from '../narrative/NarrativeTree';
import { NarrativeView } from '../narrative/NarrativeView';
import { SceneGenerationBar } from '../narrative/SceneGenerationBar';
import { useNarrative } from '../narrative/useNarrative';
import { useSceneGeneration } from '../narrative/useSceneGeneration';
import { StoryboardTree, scrollToScene } from '../storyboard/StoryboardTree';
import { StoryboardView } from '../storyboard/StoryboardView';
import { GenerationBar } from '../storyboard/GenerationBar';
import { useShotGeneration } from '../storyboard/useShotGeneration';
import { useStoryboard } from '../storyboard/useStoryboard';
import { projectRepo } from '../../storage/projects';
import { EngineLine } from './EngineLine';
import { ProjectLanguage } from './ProjectLanguage';
import frame from './EngineLine.module.css';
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
  /** Tamagotchi mode from the profile. */
  companion: boolean;
  /** Reports how many observations the Tantō has, for the top bar indicator. */
  onCopilotCount: (count: number) => void;
  /** The project changed outside this view (e.g. converted to another type). */
  onProjectChange: (project: Project) => void;
  screen: Screen;
  /** Switches between the Vault and the Studio ("Dibujar esta escena" opens the Studio). */
  onScreenChange: (screen: Screen) => void;
}

const ANCHORS = ['shot-', 'scene-', 'narrative-scene-'];

/** Scrolls to the observation's targets and outlines them briefly. */
function highlightTargets(ids: readonly string[]) {
  const assistant = getComputedStyle(document.documentElement).getPropertyValue('--assistant').trim() || '#8a4a12';
  const elements = ids
    .map((id) => ANCHORS.map((a) => document.getElementById(a + id)).find(Boolean))
    .filter((el): el is HTMLElement => Boolean(el));
  elements[0]?.scrollIntoView({
    behavior: 'smooth',
    block: 'center',
    inline: 'center',
  });
  for (const el of elements) {
    el.animate([{ boxShadow: `0 0 0 3px ${assistant}` }, { boxShadow: '0 0 0 3px transparent' }], {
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
  companion,
  onCopilotCount,
  onProjectChange,
  screen,
  onScreenChange,
}: Props) {
  const source = useSourceText(project.id);
  const storyboard = useStoryboard(project.id);
  const narrative = useNarrative(project.id);
  const cinematic = engineFor(project.discipline) === 'cinematic';
  const engineStatus = cinematic ? storyboard.status : narrative.status;
  const hasEngineData = cinematic ? storyboard.storyboard !== undefined : narrative.narrative !== undefined;
  const [tab, setTab] = useState<ViewTab>('text');
  const gen = useShotGeneration(storyboard, source.text);
  const sceneGen = useSceneGeneration(narrative, source.text);

  // "Dibujar esta escena": the Studio opens on the sheet of one scene or shot.
  const [sheetTarget, setSheetTarget] = useState<SheetTarget | null>(null);
  const [sheets, setSheets] = useState<SceneSheets>({});
  const drawSheet = (target: SheetTarget) => {
    setSheetTarget(target);
    onScreenChange('studio');
  };
  useEffect(() => {
    if (screen !== 'vault') return;
    let cancelled = false;
    // Back in the Vault: fresh thumbnails, and the card just drawn comes into view.
    projectRepo.listSheets(project.id).then((s) => !cancelled && setSheets(s), () => undefined);
    if (sheetTarget) {
      const id = sheetTarget.id;
      setSheetTarget(null);
      setTab('engine');
      requestAnimationFrame(() => requestAnimationFrame(() => highlightTargets([id])));
    }
    return () => {
      cancelled = true;
    };
    // Only when the screen changes; sheetTarget is read, not watched.
  }, [screen, project.id]);
  const sheetsProps = { sheets, onDraw: drawSheet };

  // Converting to Storyboard: keep the text and scenes, make the shots right away.
  const convertPending = useRef(false);
  const convert = async (discipline: Discipline) => {
    const updated = await projectRepo.setDiscipline(project.id, discipline);
    if (!updated) return;
    convertPending.current = engineFor(discipline) === 'cinematic';
    onProjectChange(updated);
  };
  const setLocale = async (locale: Locale | undefined) => {
    const updated = await projectRepo.setLocale(project.id, locale);
    if (updated) onProjectChange(updated);
  };
  useEffect(() => {
    if (!cinematic || !convertPending.current || storyboard.status === 'loading') return;
    convertPending.current = false;
    if (source.text.trim()) {
      gen.onBulkText(source.text);
      setTab('engine');
    }
  });
  const copilot = useCopilot({
    project,
    storyboard: storyboard.storyboard,
    narrative: narrative.narrative,
  });
  const visibleCount = copilot.observations.length;

  useEffect(() => onCopilotCount(visibleCount), [visibleCount, onCopilotCount]);
  useEffect(() => () => onCopilotCount(0), [onCopilotCount]);

  const goTo = (obs: Observation) => {
    copilot.engage(obs.rule);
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
    <StoryboardView state={storyboard} sourceText={source.text} tabs={tabs} gen={gen} {...sheetsProps} />
  ) : (
    <NarrativeView
      state={narrative}
      sourceText={source.text}
      tabs={tabs}
      gen={sceneGen}
      {...sheetsProps}
      direction={project.discipline === 'manga' ? 'rtl' : 'ltr'}
      page={templateSize(defaultTemplate(project.discipline))}
    />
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
        <CopilotPanel
          copilot={copilot}
          register={register}
          onRegisterChange={onRegisterChange}
          onGoTo={goTo}
          companion={companion}
        />
      }
    >
      {screen === 'studio' ? (
        <StudioView
          key={sheetTarget ? sheetKey(sheetTarget) : 'page'}
          projectId={project.id}
          mode={mode}
          discipline={project.discipline}
          scenes={cinematic ? undefined : (narrative.narrative?.scenes ?? [])}
          sheet={
            sheetTarget
              ? {
                  target: sheetTarget,
                  context: sheetContext(sheetTarget, narrative.narrative, storyboard.storyboard),
                  onBack: () => onScreenChange('vault'),
                }
              : undefined
          }
        />
      ) : (
        <div className={frame.frame}>
          <EngineLine project={project} onConvert={convert}>
            <ProjectLanguage
              project={project}
              preferred={loadProfile()?.dialect ?? defaultLocale}
              onChange={setLocale}
            />
          </EngineLine>
          <div className={frame.body}>
            {tab === 'engine' ? (
              engineView
            ) : (
              <SourceEditor
                project={project}
                source={source}
                tabs={tabs}
                onBulkText={cinematic ? gen.onBulkText : sceneGen.onBulkText}
                notices={
                  cinematic ? (
                    <GenerationBar gen={gen} onShowShots={() => setTab('engine')} />
                  ) : (
                    <SceneGenerationBar gen={sceneGen} onShowScenes={() => setTab('engine')} />
                  )
                }
              />
            )}
          </div>
        </div>
      )}
    </Workspace>
  );
}
