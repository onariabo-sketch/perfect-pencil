import { newId } from '../core/id';
import { normalizeProjectName, type Discipline, type Project } from '../core/project';
import { initialCopilotState, type CopilotState } from '../core/copilot/stealth';
import type { Narrative } from '../core/narrative/types';
import type { Storyboard } from '../core/storyboard/types';
import { normalizeDrawing } from '../core/studio/layers';
import { normalizeSheets, sheetKey, type SceneSheet, type SceneSheets, type SheetTarget } from '../core/studio/sheets';
import type { Drawing, LegacyDrawing } from '../core/studio/types';
import { t, type Locale } from '../i18n';
import { fill } from '../i18n/format';
import { db as defaultDb, type PerfectPencilDB } from './db';

export class InvalidProjectNameError extends Error {
  constructor() {
    super('Project name is empty');
  }
}

export interface NewProject {
  name: string;
  discipline: Discipline;
}

/** Project persistence. The UI talks to this, never to Dexie directly. */
export function createProjectRepo(db: PerfectPencilDB, now: () => number = Date.now) {
  const firstLayerName = () => fill(t.studio.layers.defaultName, { n: '1' });

  /** Read-modify-write of one sheet, so the general page and the other sheets are kept. */
  async function updateSheet(
    projectId: string,
    target: SheetTarget,
    change: (current: SceneSheet | undefined) => Omit<SceneSheet, 'updatedAt'>,
  ) {
    const time = now();
    await db.transaction('rw', db.projects, db.drawings, async () => {
      const record = await db.drawings.get(projectId);
      const key = sheetKey(target);
      const sheets = { ...record?.sheets, [key]: { ...change(record?.sheets?.[key]), updatedAt: time } };
      await db.drawings.put({ ...record, projectId, sheets, updatedAt: time });
      await db.projects.update(projectId, { updatedAt: time });
    });
  }

  return {
    async list(): Promise<Project[]> {
      return db.projects.orderBy('updatedAt').reverse().toArray();
    },

    async get(id: string): Promise<Project | undefined> {
      return db.projects.get(id);
    },

    async create({ name, discipline }: NewProject): Promise<Project> {
      const clean = normalizeProjectName(name);
      if (!clean) throw new InvalidProjectNameError();
      const time = now();
      const project: Project = {
        id: newId(),
        name: clean,
        discipline,
        createdAt: time,
        updatedAt: time,
      };
      await db.projects.add(project);
      return project;
    },

    async rename(id: string, name: string): Promise<void> {
      const clean = normalizeProjectName(name);
      if (!clean) throw new InvalidProjectNameError();
      await db.projects.update(id, { name: clean, updatedAt: now() });
    },

    /** Changes the project's type; text, shots and scenes are all kept. */
    async setDiscipline(id: string, discipline: Discipline): Promise<Project | undefined> {
      await db.projects.update(id, { discipline, updatedAt: now() });
      return db.projects.get(id);
    },

    /** Sets the project's own language, or `undefined` to follow the general preference. */
    async setLocale(id: string, locale: Locale | undefined): Promise<Project | undefined> {
      await db.projects.update(id, { locale, updatedAt: now() });
      return db.projects.get(id);
    },

    async remove(id: string): Promise<void> {
      await db.transaction('rw', [db.projects, db.sources, db.storyboards, db.narratives, db.copilot, db.drawings], async () => {
        await db.projects.delete(id);
        await db.drawings.delete(id);
        await db.sources.delete(id);
        await db.storyboards.delete(id);
        await db.narratives.delete(id);
        await db.copilot.delete(id);
      });
    },

    /** Source text of a project; empty string when nothing was ingested yet. */
    async getSourceText(projectId: string): Promise<string> {
      return (await db.sources.get(projectId))?.text ?? '';
    },

    /** Saves the source text and marks the project as modified. */
    async saveSourceText(projectId: string, text: string): Promise<void> {
      const time = now();
      await db.transaction('rw', db.projects, db.sources, async () => {
        await db.sources.put({ projectId, text, updatedAt: time });
        await db.projects.update(projectId, { updatedAt: time });
      });
    },

    /** Saved storyboard, or undefined when shots were never generated. */
    async getStoryboard(projectId: string): Promise<Storyboard | undefined> {
      return (await db.storyboards.get(projectId))?.storyboard;
    },

    async deleteStoryboard(projectId: string): Promise<void> {
      await db.storyboards.delete(projectId);
    },

    async saveStoryboard(projectId: string, storyboard: Storyboard): Promise<void> {
      const time = now();
      await db.transaction('rw', db.projects, db.storyboards, async () => {
        await db.storyboards.put({ projectId, storyboard, updatedAt: time });
        await db.projects.update(projectId, { updatedAt: time });
      });
    },

    /** Saved scene cards, or undefined when never generated. */
    async getNarrative(projectId: string): Promise<Narrative | undefined> {
      return (await db.narratives.get(projectId))?.narrative;
    },

    async deleteNarrative(projectId: string): Promise<void> {
      await db.narratives.delete(projectId);
    },

    async saveNarrative(projectId: string, narrative: Narrative): Promise<void> {
      const time = now();
      await db.transaction('rw', db.projects, db.narratives, async () => {
        await db.narratives.put({ projectId, narrative, updatedAt: time });
        await db.projects.update(projectId, { updatedAt: time });
      });
    },

    /** The page drawing; one saved before layers existed opens as "Capa 1". */
    async getDrawing(projectId: string): Promise<Drawing | undefined> {
      const saved = (await db.drawings.get(projectId))?.drawing as Drawing | LegacyDrawing | undefined;
      return saved && normalizeDrawing(saved, firstLayerName());
    },

    /** Saves the general page; the scene sheets in the same record are kept. */
    async saveDrawing(projectId: string, drawing: Drawing): Promise<void> {
      const time = now();
      await db.transaction('rw', db.projects, db.drawings, async () => {
        const record = await db.drawings.get(projectId);
        await db.drawings.put({ ...record, projectId, drawing, updatedAt: time });
        await db.projects.update(projectId, { updatedAt: time });
      });
    },

    /** Every scene and shot sheet of the project (for the thumbnails in the Vault). */
    async listSheets(projectId: string): Promise<SceneSheets> {
      const sheets = (await db.drawings.get(projectId))?.sheets;
      return sheets ? normalizeSheets(sheets, firstLayerName()) : {};
    },

    async getSheet(projectId: string, target: SheetTarget): Promise<SceneSheet | undefined> {
      const sheet = (await db.drawings.get(projectId))?.sheets?.[sheetKey(target)];
      return sheet && { ...sheet, drawing: normalizeDrawing(sheet.drawing, firstLayerName()) };
    },

    /** Saves a sheet's drawing; its "inked" mark is kept. */
    async saveSheet(projectId: string, target: SheetTarget, drawing: Drawing): Promise<void> {
      await updateSheet(projectId, target, (s) => ({ drawing, inked: s?.inked ?? false }));
    },

    /** Marks or unmarks a sheet as inked; a sheet not drawn yet starts from `blank`. */
    async setInked(projectId: string, target: SheetTarget, inked: boolean, blank: Drawing): Promise<void> {
      await updateSheet(projectId, target, (s) => ({ drawing: s?.drawing ?? blank, inked }));
    },

    async getCopilotState(projectId: string): Promise<CopilotState> {
      return (await db.copilot.get(projectId))?.state ?? initialCopilotState;
    },

    /** Tantō state is not a change to the work, so it doesn't touch updatedAt. */
    async saveCopilotState(projectId: string, state: CopilotState): Promise<void> {
      await db.copilot.put({ projectId, state });
    },
  };
}

export type ProjectRepo = ReturnType<typeof createProjectRepo>;

export const projectRepo = createProjectRepo(defaultDb);
