import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PerfectPencilDB } from './db';
import { createProjectRepo, type ProjectRepo } from './projects';
import { addSampleProjects, seedSamplesIfEmpty } from './samples';

let db: PerfectPencilDB;
let repo: ProjectRepo;
let clock = 0;
let counter = 0;

beforeEach(() => {
  db = new PerfectPencilDB(`samples-${++counter}`);
  repo = createProjectRepo(db, () => ++clock);
});

afterEach(async () => {
  await db.delete();
});

describe('sample projects storage', () => {
  it('stores both examples with their text and generated work, storyboard on top', async () => {
    await addSampleProjects(repo);
    const [first, second] = await repo.list();
    expect(first?.discipline).toBe('storyboard');
    expect(second?.discipline).toBe('manga');
    expect(await repo.getSourceText(first!.id)).toContain('INT. ESTACIÓN DE METRO');
    expect((await repo.getStoryboard(first!.id))?.scenes).toHaveLength(3);
    expect((await repo.getNarrative(second!.id))?.scenes).toHaveLength(8);
  });

  it('seeds only an empty library', async () => {
    await seedSamplesIfEmpty(repo);
    await seedSamplesIfEmpty(repo);
    expect(await repo.list()).toHaveLength(2);

    await db.projects.clear();
    await repo.create({ name: 'Mío', discipline: 'comic' });
    await seedSamplesIfEmpty(repo);
    expect(await repo.list()).toHaveLength(1);
  });
});
