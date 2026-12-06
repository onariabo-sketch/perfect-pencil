import Dexie, { type EntityTable } from 'dexie';
import type { Project } from '../core/project';

export const DB_NAME = 'perfect-pencil';

/** Local-first database. Bump the version and add an upgrade when the schema changes. */
export class PerfectPencilDB extends Dexie {
  projects!: EntityTable<Project, 'id'>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      projects: 'id, updatedAt',
    });
  }
}

export const db = new PerfectPencilDB();
