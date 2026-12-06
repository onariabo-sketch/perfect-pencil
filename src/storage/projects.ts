import { newId } from '../core/id';
import { normalizeProjectName, type Discipline, type Project } from '../core/project';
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

    async remove(id: string): Promise<void> {
      await db.projects.delete(id);
    },
  };
}

export type ProjectRepo = ReturnType<typeof createProjectRepo>;

export const projectRepo = createProjectRepo(defaultDb);
