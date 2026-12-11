import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PerfectPencilDB } from './db';
import { InvalidProjectNameError, createProjectRepo, type ProjectRepo } from './projects';
import { emptyDrawing } from '../core/studio/types';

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

  it('stores a drawing per project and deletes it with the project', async () => {
    const p = await repo.create({ name: 'Dibujo', discipline: 'manga' });
    expect(await repo.getDrawing(p.id)).toBeUndefined();
    const drawing = emptyDrawing('Capa 1');
    await repo.saveDrawing(p.id, drawing);
    expect(await repo.getDrawing(p.id)).toEqual(drawing);
    // A drawing saved before layers existed opens as "Capa 1".
    await repo.saveDrawing(p.id, { width: 2100, height: 2970, strokes: [] } as never);
    expect(await repo.getDrawing(p.id)).toEqual(drawing);
    await repo.remove(p.id);
    expect(await repo.getDrawing(p.id)).toBeUndefined();
  });

  it('keeps a sheet per scene or shot apart from the general page', async () => {
    const p = await repo.create({ name: 'Hojas', discipline: 'manga' });
    const scene = { kind: 'scene', id: 'sc1' } as const;
    const shot = { kind: 'shot', id: 'sh1' } as const;
    const page = emptyDrawing('Capa 1');
    const sketch = { ...emptyDrawing('Capa 1'), activeLayerId: 'layer-1', width: 2000 };
    expect(await repo.listSheets(p.id)).toEqual({});
    expect(await repo.getSheet(p.id, scene)).toBeUndefined();

    clock = 2_000;
    await repo.saveSheet(p.id, scene, sketch);
    expect(await repo.getSheet(p.id, scene)).toEqual({ drawing: sketch, inked: false, updatedAt: 2_000 });
    expect((await repo.get(p.id))!.updatedAt).toBe(2_000);
    // Only a sheet: the project has no general page yet.
    expect(await repo.getDrawing(p.id)).toBeUndefined();

    // Saving the general page keeps the sheets, and the other way round.
    await repo.saveDrawing(p.id, page);
    await repo.saveSheet(p.id, shot, page);
    expect(await repo.getDrawing(p.id)).toEqual(page);
    expect(Object.keys(await repo.listSheets(p.id)).sort()).toEqual(['scene:sc1', 'shot:sh1']);

    // The inked mark survives later saves of the drawing.
    await repo.setInked(p.id, scene, true, page);
    await repo.saveSheet(p.id, scene, page);
    expect(await repo.getSheet(p.id, scene)).toMatchObject({ drawing: page, inked: true });
    await repo.setInked(p.id, scene, false, page);
    expect((await repo.getSheet(p.id, scene))!.inked).toBe(false);

    // Marking a sheet never drawn creates it blank.
    await repo.setInked(p.id, { kind: 'scene', id: 'new' }, true, page);
    expect(await repo.getSheet(p.id, { kind: 'scene', id: 'new' })).toMatchObject({ drawing: page, inked: true });

    await repo.remove(p.id);
    expect(await repo.listSheets(p.id)).toEqual({});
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

describe('project language', () => {
  it('starts following the general preference, then keeps its own and can go back', async () => {
    const p = await repo.create({ name: 'Ronin', discipline: 'manga' });
    expect(p.locale).toBeUndefined();

    clock = 2_000;
    const set = await repo.setLocale(p.id, 'es-CL');
    expect(set?.locale).toBe('es-CL');
    expect(set?.updatedAt).toBe(2_000);
    expect((await repo.get(p.id))?.locale).toBe('es-CL');

    const cleared = await repo.setLocale(p.id, undefined);
    expect(cleared && 'locale' in cleared).toBe(false);
  });
});

describe('source text', () => {
  it('is empty for a new project', async () => {
    const p = await repo.create({ name: 'Guion', discipline: 'storyboard' });
    expect(await repo.getSourceText(p.id)).toBe('');
  });

  it('saves text and bumps the project modification time', async () => {
    const p = await repo.create({ name: 'Guion', discipline: 'storyboard' });
    clock = 5_000;
    await repo.saveSourceText(p.id, 'INT. CASA - NOCHE');
    expect(await repo.getSourceText(p.id)).toBe('INT. CASA - NOCHE');
    expect((await repo.get(p.id))?.updatedAt).toBe(5_000);
  });

  it('is deleted together with its project', async () => {
    const p = await repo.create({ name: 'Guion', discipline: 'manga' });
    await repo.saveSourceText(p.id, 'notas');
    await repo.remove(p.id);
    expect(await db.sources.count()).toBe(0);
  });
});

describe('storyboard', () => {
  const storyboard = {
    scenes: [{ id: 's1', heading: 'INT. CASA - DÍA', shots: [] }],
  };

  it('is undefined until generated, then saved and deleted with the project', async () => {
    const p = await repo.create({ name: 'Corto', discipline: 'storyboard' });
    expect(await repo.getStoryboard(p.id)).toBeUndefined();
    clock = 7_000;
    await repo.saveStoryboard(p.id, storyboard);
    expect(await repo.getStoryboard(p.id)).toEqual(storyboard);
    expect((await repo.get(p.id))?.updatedAt).toBe(7_000);
    await repo.remove(p.id);
    expect(await db.storyboards.count()).toBe(0);
  });
});

describe('narrative', () => {
  const narrative = {
    templateId: 'kishotenketsu' as const,
    scenes: [{ id: 'n1', title: 'Llegada', summary: '', tension: 3 }],
  };

  it('is saved, read and deleted with the project', async () => {
    const p = await repo.create({ name: 'Faro', discipline: 'manga' });
    expect(await repo.getNarrative(p.id)).toBeUndefined();
    await repo.saveNarrative(p.id, narrative);
    expect(await repo.getNarrative(p.id)).toEqual(narrative);
    await repo.remove(p.id);
    expect(await db.narratives.count()).toBe(0);
  });
});

describe('copilot state', () => {
  it('defaults to active with nothing dismissed, and is deleted with the project', async () => {
    const p = await repo.create({ name: 'Faro', discipline: 'manga' });
    expect(await repo.getCopilotState(p.id)).toEqual({ dismissed: [], consecutiveDismissals: 0, silenced: false });
    const state = { dismissed: ['x'], consecutiveDismissals: 3, silenced: true };
    clock = 9_000;
    await repo.saveCopilotState(p.id, state);
    expect(await repo.getCopilotState(p.id)).toEqual(state);
    expect((await repo.get(p.id))?.updatedAt).toBe(1_000);
    await repo.remove(p.id);
    expect(await db.copilot.count()).toBe(0);
  });
});

describe('schema upgrade', () => {
  it('keeps v1 projects when opening the v2 database', async () => {
    const name = `upgrade-${++counter}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({ projects: 'id, updatedAt' });
    await v1.table('projects').add({ id: 'old', name: 'Antiguo', discipline: 'comic', createdAt: 1, updatedAt: 1 });
    v1.close();

    const v2 = new PerfectPencilDB(name);
    const upgraded = createProjectRepo(v2);
    expect((await upgraded.list()).map((p) => p.name)).toEqual(['Antiguo']);
    expect(await upgraded.getSourceText('old')).toBe('');
    await v2.delete();
  });
});
