import Dexie, { type EntityTable } from 'dexie';
import type { Project } from '../core/project';

export const DB_NAME = 'perfect-pencil';

/** Raw text (script or notes) pasted or imported into a project. */
export interface ProjectSource {
  projectId: string;
  text: string;
  updatedAt: number;
}

/**
 * Local-first database. To change the schema, add a new version() below and
 * keep the old ones so existing users' data is upgraded.
 */
export class PerfectPencilDB extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  sources!: EntityTable<ProjectSource, 'projectId'>;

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
  }
}

export const db = new PerfectPencilDB();
