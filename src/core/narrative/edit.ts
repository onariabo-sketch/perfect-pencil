import { newId } from '../id';
import { isBeatOf } from './templates';
import { DEFAULT_TENSION, MAX_TENSION, MIN_TENSION, type Narrative, type NarrativeScene, type TemplateId } from './types';

/** Pure edits: each returns a new narrative. */

export const clampTension = (value: number) =>
  Math.min(MAX_TENSION, Math.max(MIN_TENSION, Math.round(value)));

export function updateScene(
  n: Narrative,
  sceneId: string,
  patch: Partial<Omit<NarrativeScene, 'id'>>,
): Narrative {
  return {
    ...n,
    scenes: n.scenes.map((s) => {
      if (s.id !== sceneId) return s;
      const next = { ...s, ...patch };
      if (patch.tension !== undefined) next.tension = clampTension(patch.tension);
      if ('beatId' in patch && !patch.beatId) delete next.beatId;
      return next;
    }),
  };
}

/** Assigns a beat to one scene; a beat can only belong to one scene at a time. */
export function assignBeat(n: Narrative, sceneId: string, beatId: string | undefined): Narrative {
  return {
    ...n,
    scenes: n.scenes.map((s) => {
      if (s.id === sceneId) {
        const { beatId: _old, ...rest } = s;
        return beatId ? { ...rest, beatId } : rest;
      }
      if (beatId && s.beatId === beatId) {
        const { beatId: _taken, ...rest } = s;
        return rest;
      }
      return s;
    }),
  };
}

export function addScene(n: Narrative, title: string): Narrative {
  return { ...n, scenes: [...n.scenes, { id: newId(), title, summary: '', tension: DEFAULT_TENSION }] };
}

export function deleteScene(n: Narrative, sceneId: string): Narrative {
  return { ...n, scenes: n.scenes.filter((s) => s.id !== sceneId) };
}

export function moveScene(n: Narrative, from: number, to: number): Narrative {
  if (from === to || from < 0 || to < 0 || from >= n.scenes.length || to >= n.scenes.length) return n;
  const scenes = [...n.scenes];
  const [moved] = scenes.splice(from, 1);
  if (moved) scenes.splice(to, 0, moved);
  return { ...n, scenes };
}

/** Switches template; beat tags that don't exist in the new template are dropped. */
export function setTemplate(n: Narrative, templateId: TemplateId): Narrative {
  return {
    templateId,
    scenes: n.scenes.map((s) => {
      if (!s.beatId || isBeatOf(templateId, s.beatId)) return s;
      const { beatId: _dropped, ...rest } = s;
      return rest;
    }),
  };
}
