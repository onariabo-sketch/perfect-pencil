import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PerfectPencilDB } from './db';
import { InvalidProjectNameError, createProjectRepo, type ProjectRepo } from './projects';

let db: PerfectPencilDB;
let repo: ProjectRepo;
let clock: number;
let dbName: string;
let counter = 0;

beforeEach(() => {
  dbName = `test-${++counter}`;
  db = new PerfectPencilDB(dbName);
  clock = 1_000;
  repo = createProjectRepo(db, () => clock);
});

afterEach(async () => {
  await db.delete();
});

describe('project repository', () => {
  it('creates a project with a clean name', async () => {
    const p = await repo.create({ name: '  Ronin  ', discipline: 'manga' });
    expect(p).toMatchObject({ name: 'Ronin', discipline: 'manga', createdAt: 1_000, updatedAt: 1_000 });
    expect(await repo.get(p.id)).toEqual(p);
  });

  it('rejects empty names', async () => {
    await expect(repo.create({ name: '  ', discipline: 'comic' })).rejects.toBeInstanceOf(
      InvalidProjectNameError,
    );
  });

  it('lists projects by most recent change first', async () => {
    const a = await repo.create({ name: 'A', discipline: 'webtoon' });
    clock = 2_000;
    await repo.create({ name: 'B', discipline: 'storyboard' });
    clock = 3_000;
    await repo.rename(a.id, 'A renamed');
    const names = (await repo.list()).map((p) => p.name);
    expect(names).toEqual(['A renamed', 'B']);
  });

  it('deletes a project', async () => {
    const p = await repo.create({ name: 'Temp', discipline: 'manhua' });
    await repo.remove(p.id);
    expect(await repo.list()).toEqual([]);
  });

  it('keeps projects after the database is reopened', async () => {
    await repo.create({ name: 'Persistente', discipline: 'storyboard' });
    db.close();
    const reopened = new PerfectPencilDB(dbName);
    const names = (await createProjectRepo(reopened).list()).map((p) => p.name);
    expect(names).toEqual(['Persistente']);
    db = reopened;
  });
});
