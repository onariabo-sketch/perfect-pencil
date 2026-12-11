import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup, serializeBackup } from '../core/backup/format';
import { dismiss } from '../core/copilot/stealth';
import { createBackupStore, type BackupStore } from './backup';
import { PerfectPencilDB } from './db';
import { createProjectRepo, type ProjectRepo } from './projects';
import { addSampleProjects } from './samples';

let db: PerfectPencilDB;
let repo: ProjectRepo;
let store: BackupStore;
let counter = 0;
let clock = 1_000;

beforeEach(async () => {
  db = new PerfectPencilDB(`backup-${++counter}`);
  repo = createProjectRepo(db, () => ++clock);
  store = createBackupStore(db, ' (copia)');
  await addSampleProjects(repo);
  const [first] = await repo.list();
  await repo.saveDrawing(first!.id, {
    width: 2100,
    height: 2970,
    strokes: [
      {
        id: 's1',
        tool: 'brush',
        color: '#16161a',
        size: 6,
        pressure: true,
        points: [{ x: 5, y: 5, p: 0.7, t: 0 }],
        panelId: 'p1',
      },
    ],
    layer0: {
      margin: 90,
      gutter: 40,
      root: {
        kind: 'split',
        id: 'split-1',
        cut: { id: 'cut-1', kind: 'arc', a: { x: 600, y: 2880 }, m: { x: 1050, y: 2400 }, b: { x: 1500, y: 2880 } },
        inside: { kind: 'panel', id: 'p1', sceneId: 'scene-x' },
        outside: { kind: 'panel', id: 'p2' },
      },
    },
  } as never);
  await repo.saveCopilotState(first!.id, dismiss({ dismissed: [], consecutiveDismissals: 0, silenced: false }, 'obs-1'));
});

afterEach(async () => {
  await db.delete();
});

/** Every table, for before/after comparisons. */
const snapshot = async () => ({
  projects: await db.projects.toArray(),
  sources: await db.sources.toArray(),
  storyboards: await db.storyboards.toArray(),
  narratives: await db.narratives.toArray(),
  copilot: await db.copilot.toArray(),
});

const exportFile = async (ids?: string[]) =>
  serializeBackup(createBackup(await store.exportProjects(ids), new Date(2026, 11, 6)));

describe('backup store', () => {
  it('export then import into an empty database gives identical projects', async () => {
    const before = await snapshot();
    const parsed = parseBackup(await exportFile(), 'Capa 1');
    if (!parsed.ok) throw new Error(parsed.error);

    const other = new PerfectPencilDB(`backup-target-${counter}`);
    const target = createBackupStore(other, ' (copia)');
    for (const b of parsed.backup.projects) await target.importBundle(b, 'new');

    // Same projects, text, shots, scenes, curve and Tantō state, in the same order.
    expect(await target.exportProjects()).toEqual(await store.exportProjects());
    expect(await other.projects.toArray()).toEqual(before.projects);
    expect((await target.exportProjects()).some((b) => b.copilot.dismissed.includes('obs-1'))).toBe(true);
    expect((await target.exportProjects()).some((b) => b.drawing?.layers[0]?.strokes[0]?.id === 's1')).toBe(true);
    // Layer 0 panels travel with the drawing.
    expect((await target.exportProjects()).some((b) => b.drawing?.layer0?.root.kind === 'split')).toBe(true);
    await other.delete();
  });

  it('carries the scene and shot sheets, even for a project without a general page', async () => {
    const [first, second] = await repo.list();
    const blank = { width: 2100, height: 2970, layers: [{ id: 'l1', name: 'Capa 1', visible: true, locked: false, opacity: 1, strokes: [] }], activeLayerId: 'l1' };
    await repo.saveSheet(first!.id, { kind: 'scene', id: 'sc1' }, blank);
    await repo.setInked(first!.id, { kind: 'scene', id: 'sc1' }, true, blank);
    await repo.saveSheet(second!.id, { kind: 'shot', id: 'sh1' }, blank);
    const parsed = parseBackup(await exportFile(), 'Capa 1');
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.backup.formatVersion).toBe(3);

    const other = new PerfectPencilDB(`backup-sheets-${counter}`);
    const target = createBackupStore(other, ' (copia)');
    for (const b of parsed.backup.projects) await target.importBundle(b, 'new');
    const targetRepo = createProjectRepo(other);
    expect(await targetRepo.getSheet(first!.id, { kind: 'scene', id: 'sc1' })).toMatchObject({ drawing: blank, inked: true });
    expect(await targetRepo.getSheet(second!.id, { kind: 'shot', id: 'sh1' })).toMatchObject({ drawing: blank, inked: false });
    expect(await targetRepo.getDrawing(second!.id)).toBeUndefined();
    // A project with no sheets exports without the field.
    expect((await store.exportProjects()).filter((b) => b.sheets)).toHaveLength(2);
    await other.delete();
  });

  it('exports one project or all of them', async () => {
    const [first] = await repo.list();
    expect(await store.exportProjects([first!.id])).toHaveLength(1);
    expect(await store.exportProjects()).toHaveLength((await repo.list()).length);
  });

  it('detects conflicts and never overwrites in "new" mode', async () => {
    const [bundle] = await store.exportProjects();
    expect(await store.conflicts([bundle!])).toEqual(new Set([bundle!.project.id]));
    const before = await snapshot();
    await expect(store.importBundle(bundle!, 'new')).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  });

  it('imports a copy under a new id and name', async () => {
    const [bundle] = await store.exportProjects();
    const before = (await repo.list()).length;
    const id = await store.importBundle(bundle!, 'copy');
    expect(id).not.toBe(bundle!.project.id);
    expect((await repo.get(id))?.name).toBe(`${bundle!.project.name} (copia)`);
    expect(await repo.getSourceText(id)).toBe(bundle!.sourceText);
    expect(await repo.list()).toHaveLength(before + 1);
  });

  it('replaces a project, dropping data the file does not have', async () => {
    const [bundle] = await store.exportProjects();
    const id = bundle!.project.id;
    const before = (await repo.list()).length;
    await repo.saveSourceText(id, 'cambio local');
    await store.importBundle({ ...bundle!, storyboard: undefined }, 'replace');
    expect(await repo.getSourceText(id)).toBe(bundle!.sourceText);
    expect(await repo.getStoryboard(id)).toBeUndefined();
    expect(await repo.list()).toHaveLength(before);
  });

  it('leaves existing data untouched when a file is corrupt or from an unknown version', async () => {
    const before = await snapshot();
    const good = await exportFile();
    for (const bad of [good.slice(0, good.length / 2), good.replace('"formatVersion": 3', '"formatVersion": 99')]) {
      expect(parseBackup(bad, 'Capa 1').ok).toBe(false);
    }
    expect(await snapshot()).toEqual(before);
  });
});
