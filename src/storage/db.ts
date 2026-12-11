import Dexie, { type EntityTable } from 'dexie';
import type { Project } from '../core/project';
import type { CopilotState } from '../core/copilot/stealth';
import type { Narrative } from '../core/narrative/types';
import type { Storyboard } from '../core/storyboard/types';
import type { SceneSheets } from '../core/studio/sheets';
import type { Drawing } from '../core/studio/types';
import { DEMO_DB_NAME, isDemoMode } from './demoMode';

export const DB_NAME = 'perfect-pencil';

/** Raw text (script or notes) pasted or imported into a project. */
export interface ProjectSource {
  projectId: string;
  text: string;
  updatedAt: number;
}

/** Shot cards generated from a storyboard project's script. */
export interface ProjectStoryboard {
  projectId: string;
  storyboard: Storyboard;
  updatedAt: number;
}

/** Scene cards and tension curve of a serialized project (manga, webtoon, comic, manhua). */
export interface ProjectNarrative {
  projectId: string;
  narrative: Narrative;
  updatedAt: number;
}

/**
 * Scene Studio (Screen 2) drawings of a project: the general page and, since
 * task 1.2, one sheet per scene or shot. Both are fields of the same record,
 * so the table schema is unchanged.
 */
export interface ProjectDrawing {
  projectId: string;
  /** Absent when only scene sheets were drawn. */
  drawing?: Drawing;
  sheets?: SceneSheets;
  updatedAt: number;
}

/** Tantō state per project: dismissed observations and Stealth Mode. */
export interface ProjectCopilot {
  projectId: string;
  state: CopilotState;
}

/**
 * Local-first database. To change the schema, add a new version() below and
 * keep the old ones so existing users' data is upgraded.
 */
export class PerfectPencilDB extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  sources!: EntityTable<ProjectSource, 'projectId'>;
  storyboards!: EntityTable<ProjectStoryboard, 'projectId'>;
  narratives!: EntityTable<ProjectNarrative, 'projectId'>;
  copilot!: EntityTable<ProjectCopilot, 'projectId'>;
  drawings!: EntityTable<ProjectDrawing, 'projectId'>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      projects: 'id, updatedAt',
    });
    // v2: source text kept apart so the library list stays light.
    this.version(2).stores({
      projects: 'id, updatedAt',
      sources: 'projectId',
    });
    // v3: storyboard shot cards (Task 4).
    this.version(3).stores({
      projects: 'id, updatedAt',
      sources: 'projectId',
      storyboards: 'projectId',
    });
    // v4: dramatic curve scene cards (Task 5).
    this.version(4).stores({
      projects: 'id, updatedAt',
      sources: 'projectId',
      storyboards: 'projectId',
      narratives: 'projectId',
    });
    // v5: Tantō state (Task 6).
    this.version(5).stores({
      projects: 'id, updatedAt',
      sources: 'projectId',
      storyboards: 'projectId',
      narratives: 'projectId',
      copilot: 'projectId',
    });
    // v6: Scene Studio drawings (Screen 2, stage 2A).
    this.version(6).stores({
      projects: 'id, updatedAt',
      sources: 'projectId',
      storyboards: 'projectId',
      narratives: 'projectId',
      copilot: 'projectId',
      drawings: 'projectId',
    });
  }
}

/** Database the app opens: the demo workspace in Demo Mode, the real projects otherwise. */
export function activeDbName(demo: boolean): string {
  return demo ? DEMO_DB_NAME : DB_NAME;
}

export const db = new PerfectPencilDB(activeDbName(isDemoMode()));
