import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activeDbName, DB_NAME, PerfectPencilDB } from './db';
import { DEMO_DB_NAME, isDemoMode, NotDemoDatabaseError, resetDemoDatabase, saveDemoMode } from './demoMode';
import { t } from '../i18n';
import { createProjectRepo, type ProjectRepo } from './projects';
import { addSampleProjects, seedSamplesIfEmpty } from './samples';

let realDb: PerfectPencilDB;
let demoDb: PerfectPencilDB;
let real: ProjectRepo;
let demo: ProjectRepo;
let clock = 0;

beforeEach(async () => {
  realDb = new PerfectPencilDB(activeDbName(false));
  demoDb = new PerfectPencilDB(activeDbName(true));
  real = createProjectRepo(realDb, () => ++clock);
  demo = createProjectRepo(demoDb, () => ++clock);
});

afterEach(async () => {
  await realDb.delete();
  await demoDb.delete();
  vi.unstubAllGlobals();
});

/** The user's real library: one own project, plus the examples (same names the demo uses). */
async function seedRealLibrary() {
  const own = await real.create({ name: 'Mi obra', discipline: 'manga' });
  await real.saveSourceText(own.id, 'Texto real del autor');
  await addSampleProjects(real);
  return own;
}

async function snapshot(repo: ProjectRepo) {
  const projects = await repo.list();
  return Promise.all(projects.map(async (p) => ({ ...p, source: await repo.getSourceText(p.id) })));
}

describe('Demo Mode database', () => {
  it('opens a different database from the real one, with the same tables', () => {
    expect(activeDbName(false)).toBe(DB_NAME);
    expect(activeDbName(true)).toBe(DEMO_DB_NAME);
    expect(DEMO_DB_NAME).not.toBe(DB_NAME);
    expect(demoDb.tables.map((t) => t.name).sort()).toEqual(realDb.tables.map((t) => t.name).sort());
    expect(demoDb.verno).toBe(realDb.verno);
  });

  it('seeds the examples into the demo even when the real library is full', async () => {
    await seedRealLibrary();
    await seedSamplesIfEmpty(demo);
    const names = (await demo.list()).map((p) => p.name).sort();
    expect(names).toEqual(Object.values(t.library.samples).sort());
  });

  it('never changes the real projects while the demo is edited, renamed and emptied', async () => {
    await seedRealLibrary();
    const before = await snapshot(real);

    await seedSamplesIfEmpty(demo);
    const [first, second] = await demo.list();
    await demo.rename(first!.id, 'Cambiado en la demo');
    await demo.saveSourceText(second!.id, 'Texto escrito en la demo');
    await demo.create({ name: 'Proyecto nuevo de demo', discipline: 'webtoon' });
    for (const p of await demo.list()) await demo.remove(p.id);

    expect(await demo.list()).toEqual([]);
    expect(await snapshot(real)).toEqual(before);
  });

  it('reset deletes only the demo workspace, which comes back with the examples', async () => {
    await seedRealLibrary();
    const before = await snapshot(real);
    await seedSamplesIfEmpty(demo);
    await demo.create({ name: 'Borrador de demo', discipline: 'comic' });

    await resetDemoDatabase(demoDb);
    expect(await Dexie.exists(DEMO_DB_NAME)).toBe(false);
    expect(await snapshot(real)).toEqual(before);

    const reopened = createProjectRepo(new PerfectPencilDB(DEMO_DB_NAME), () => ++clock);
    await seedSamplesIfEmpty(reopened);
    expect((await reopened.list()).map((p) => p.name)).not.toContain('Borrador de demo');
    expect(await reopened.list()).toHaveLength(3);
  });

  it('refuses to reset the real database', async () => {
    await seedRealLibrary();
    const before = await snapshot(real);
    await expect(resetDemoDatabase(realDb)).rejects.toBeInstanceOf(NotDemoDatabaseError);
    expect(await snapshot(real)).toEqual(before);
  });
});

describe('Demo Mode switch', () => {
  it('is off by default and remembers entering and leaving', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    });
    expect(isDemoMode()).toBe(false);
    saveDemoMode(true);
    expect(isDemoMode()).toBe(true);
    saveDemoMode(false);
    expect(isDemoMode()).toBe(false);
  });

  it('stays in normal mode when storage is unavailable', () => {
    vi.stubGlobal('window', undefined);
    expect(isDemoMode()).toBe(false);
    expect(() => saveDemoMode(true)).not.toThrow();
  });
});
