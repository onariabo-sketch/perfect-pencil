import { useState } from 'react';
import { buildStoryboard, isStale, storyboardByParagraphs } from '../../core/storyboard/build';
import { shotCount } from '../../core/storyboard/edit';
import type { StoryboardState } from './useStoryboard';

export type GenerationNotice =
  | { kind: 'generated'; shots: number; ignored: number; endMarker?: string }
  | { kind: 'noStructure' }
  | { kind: 'empty' };

/**
 * Turns the source text into shots: automatically when text is pasted or
 * imported into a project without shots, and on request (with confirmation
 * when shots already exist). Every change goes through the undo history.
 */
export function useShotGeneration(state: StoryboardState, text: string) {
  const [notice, setNotice] = useState<GenerationNotice | null>(null);
  const [confirming, setConfirming] = useState(false);
  const hasShots = state.storyboard !== undefined && shotCount(state.storyboard) > 0;

  const run = (source: string = text) => {
    setConfirming(false);
    const result = buildStoryboard(source);
    if (result.kind !== 'ok') {
      setNotice({ kind: result.kind });
      return;
    }
    state.apply(result.storyboard);
    setNotice({
      kind: 'generated',
      shots: shotCount(result.storyboard),
      ignored: result.ignoredAfterEnd,
      ...(result.endMarker ? { endMarker: result.endMarker } : {}),
    });
  };

  return {
    notice,
    confirming,
    hasShots,
    /** The text changed after the shots were generated. */
    stale: hasShots && isStale(state.storyboard, text),
    /** Toolbar button: generate, or ask before replacing existing shots. */
    request: () => (hasShots ? setConfirming(true) : run()),
    confirm: () => run(),
    cancel: () => setConfirming(false),
    /** After a paste or an import: generate if there are no shots, else ask before replacing. */
    onBulkText: (newText: string) => {
      if (state.status === 'loading' || !newText.trim()) return;
      if (hasShots) setConfirming(true);
      else run(newText);
    },
    byParagraphs: () => {
      const sb = storyboardByParagraphs(text);
      state.apply(sb);
      setNotice({ kind: 'generated', shots: shotCount(sb), ignored: 0 });
    },
    dismiss: () => setNotice(null),
  };
}

export type ShotGeneration = ReturnType<typeof useShotGeneration>;
