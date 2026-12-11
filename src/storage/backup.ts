import { initialCopilotState } from '../core/copilot/stealth';
import type { ProjectBundle } from '../core/backup/format';
import { newId } from '../core/id';
import { MAX_PROJECT_NAME_LENGTH } from '../core/project';
import { normalizeDrawing } from '../core/studio/layers';
import type { Drawing, LegacyDrawing } from '../core/studio/types';
import { t } from '../i18n';
import { fill } from '../i18n/format';
import { db as defaultDb, type PerfectPencilDB } from './db';

/** How an imported project is written. 'new' is only valid when its id is free. */
export type ImportMode = 'new' | 'replace' | 'copy';

/** Reads and writes whole projects for backup files. */
/** copySuffix is appended to the name of a project imported as a copy. */
export function createBackupStore(db: PerfectPencilDB, copySuffix: string, firstLayerName = fill(t.studio.layers.defaultName, { n: '1' })) {
  const tables = [db.projects, db.sources, db.storyboards, db.narratives, db.copilot, db.drawings];

  async function readBundle(id: string): Promise<ProjectBundle | undefined> {
    const project = await db.projects.get(id);
    if (!project) return undefined;
    const [source, storyboard, narrative, copilot, drawing] = await Promise.all([
      db.sources.get(id),
      db.storyboards.get(id),
      db.narratives.get(id),
      db.copilot.get(id),
      db.drawings.get(id),
    ]);
    return {
      project,
      sourceText: source?.text ?? '',
      ...(storyboard ? { storyboard: storyboard.storyboard } : {}),
      ...(narrative ? { narrative: narrative.narrative } : {}),
      // Drawings saved before layers existed leave as one layer (backup v3).
      ...(drawing?.drawing ? { drawing: normalizeDrawing(drawing.drawing as Drawing | LegacyDrawing, firstLayerName) } : {}),
      ...(drawing?.sheets && Object.keys(drawing.sheets).length > 0 ? { sheets: drawing.sheets } : {}),
      copilot: copilot?.state ?? initialCopilotState,
    };
  }

  return {
    /** Bundles for the given projects, or for every project (most recent first). */
    async exportProjects(ids?: string[]): Promise<ProjectBundle[]> {
      const list = ids ?? (await db.projects.orderBy('updatedAt').reverse().primaryKeys());
      const bundles = await db.transaction('r', tables, () => Promise.all(list.map(readBundle)));
      return bundles.filter((b): b is ProjectBundle => b !== undefined);
    },

    /** Ids from the file that already exist locally. */
    async conflicts(bundles: ProjectBundle[]): Promise<Set<string>> {
      const found = await db.projects.bulkGet(bundles.map((b) => b.project.id));
      return new Set(found.filter((p) => p !== undefined).map((p) => p!.id));
    },

    /**
     * Writes one project atomically: either everything lands or nothing changes.
     * Returns the id it was stored under.
     */
    async importBundle(bundle: ProjectBundle, mode: ImportMode): Promise<string> {
      return db.transaction('rw', tables, async () => {
        const existing = await db.projects.get(bundle.project.id);
        if (mode === 'new' && existing) throw new Error('Project already exists');

        const project =
          mode === 'copy'
            ? { ...bundle.project, id: newId(), name: copyName(bundle.project.name, copySuffix) }
            : bundle.project;
        const id = project.id;
        if (mode === 'replace') {
          for (const table of tables) await table.delete(id);
        }
        const time = project.updatedAt;
        await db.projects.put(project);
        await db.sources.put({ projectId: id, text: bundle.sourceText, updatedAt: time });
        if (bundle.storyboard) await db.storyboards.put({ projectId: id, storyboard: bundle.storyboard, updatedAt: time });
        if (bundle.narrative) await db.narratives.put({ projectId: id, narrative: bundle.narrative, updatedAt: time });
        if (bundle.drawing || bundle.sheets) {
          await db.drawings.put({
            projectId: id,
            ...(bundle.drawing ? { drawing: bundle.drawing } : {}),
            ...(bundle.sheets ? { sheets: bundle.sheets } : {}),
            updatedAt: time,
          });
        }
        await db.copilot.put({ projectId: id, state: bundle.copilot });
        return id;
      });
    },
  };
}

export function copyName(name: string, suffix: string): string {
  return name.slice(0, MAX_PROJECT_NAME_LENGTH - suffix.length).trimEnd() + suffix;
}

export type BackupStore = ReturnType<typeof createBackupStore>;

export const backupStore = createBackupStore(defaultDb, t.backup.copySuffix);
