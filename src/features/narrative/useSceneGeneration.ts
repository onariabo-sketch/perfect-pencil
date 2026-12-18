import { useState } from 'react';
import { buildNarrative, isNarrativeStale } from '../../core/narrative/extract';
import { DEFAULT_TEMPLATE } from '../../core/narrative/templates';
import type { NarrativeState } from './useNarrative';

export type SceneNotice =
  | { kind: 'generated'; scenes: number; byParagraphs: boolean; ignored: number }
  | { kind: 'empty' };

/**
 * Turns the source text into scene cards: automatically when text is pasted
 * or imported into a project without scenes, and on request (asking first when
 * scenes exist). Every change goes through the undo history.
 */
export function useSceneGeneration(state: NarrativeState, text: string) {
  const [notice, setNotice] = useState<SceneNotice | null>(null);
  const [confirming, setConfirming] = useState(false);
  /** What the last generation put in place; undo is offered while it is still there untouched. */
  const [generated, setGenerated] = useState<unknown>(null);
  const hasScenes = (state.narrative?.scenes.length ?? 0) > 0;

  const run = (source: string = text) => {
    setConfirming(false);
    const built = buildNarrative(source, state.narrative?.templateId ?? DEFAULT_TEMPLATE);
    if (built.narrative.scenes.length === 0) {
      setNotice({ kind: 'empty' });
      return;
    }
    state.apply(built.narrative);
    setGenerated(built.narrative);
    setNotice({
      kind: 'generated',
      scenes: built.narrative.scenes.length,
      byParagraphs: built.byParagraphs,
      ignored: built.ignoredAfterEnd,
    });
  };

  return {
    notice,
    confirming,
    hasScenes,
    /** The text changed after the scenes were generated. */
    stale: hasScenes && isNarrativeStale(state.narrative, text),
    request: () => (hasScenes ? setConfirming(true) : run()),
    confirm: () => run(),
    cancel: () => setConfirming(false),
    /** After a paste or an import: generate if there are no scenes, else ask. */
    onBulkText: (newText: string) => {
      if (state.status === 'loading' || !newText.trim()) return;
      if (hasScenes) setConfirming(true);
      else run(newText);
    },
    dismiss: () => setNotice(null),
    /** The generated result is still on screen as it came out, so one undo takes it back. */
    canUndoGeneration: notice?.kind === 'generated' && generated !== null && state.narrative === generated && state.canUndo,
    undoGeneration: () => {
      if (state.narrative !== generated) return;
      state.undo();
      setGenerated(null);
      setNotice(null);
    },
  };
}

export type SceneGeneration = ReturnType<typeof useSceneGeneration>;
