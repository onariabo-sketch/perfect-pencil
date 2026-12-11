import { useCallback, useRef, useState } from 'react';
import { backupFileName, createBackup, parseBackup, serializeBackup, type ProjectBundle } from '../../core/backup/format';
import { markExported, shouldRemind, snooze, type BackupState } from '../../core/backup/reminder';
import type { Project } from '../../core/project';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { backupStore, type ImportMode } from '../../storage/backup';
import { loadBackupState, saveBackupState } from '../../storage/preferences';

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export type Notice = { kind: 'info' | 'error'; text: string };

/** A project from the file whose id already exists here, waiting for a decision. */
export interface PendingConflict {
  name: string;
  localName: string;
}

type Choice = Exclude<ImportMode, 'new'> | 'skip';

function download(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Export / import of backup files plus the export reminder. */
export function useBackup(projects: Project[], refresh: () => Promise<void>, demo = false) {
  const [state, setState] = useState<BackupState>(loadBackupState);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [conflict, setConflict] = useState<PendingConflict | null>(null);
  const [busy, setBusy] = useState(false);
  const resolveConflict = useRef<((choice: Choice) => void) | null>(null);

  const update = (next: BackupState) => {
    setState(next);
    saveBackupState(next);
  };

  const exportProjects = async (ids?: string[]) => {
    try {
      const bundles = await backupStore.exportProjects(ids);
      if (bundles.length === 0) return;
      const now = new Date();
      const label = bundles.length === 1 && ids ? bundles[0]!.project.name : t.backup.allProjectsFileLabel;
      const file = backupFileName(label, now);
      download(file, serializeBackup(createBackup(bundles, now)));
      // A backup only counts for the reminder when it covers every real project (never in Demo Mode).
      if (!demo && (!ids || projects.length === 1)) update(markExported(loadBackupState(), now.getTime()));
      setNotice({ kind: 'info', text: fill(t.backup.exported, { file }) });
    } catch {
      setNotice({ kind: 'error', text: t.backup.exportFailed });
    }
  };

  const ask = (bundle: ProjectBundle) =>
    new Promise<Choice>((resolve) => {
      resolveConflict.current = resolve;
      const local = projects.find((p) => p.id === bundle.project.id);
      setConflict({ name: bundle.project.name, localName: local?.name ?? bundle.project.name });
    });

  const chooseConflict = useCallback((choice: Choice) => {
    setConflict(null);
    resolveConflict.current?.(choice);
    resolveConflict.current = null;
  }, []);

  const importFile = async (file: File) => {
    setNotice(null);
    if (file.size > MAX_BACKUP_BYTES) {
      setNotice({ kind: 'error', text: t.backup.errors.tooLarge });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setNotice({ kind: 'error', text: t.backup.errors.readFailed });
      return;
    }
    const parsed = parseBackup(text, fill(t.studio.layers.defaultName, { n: '1' }));
    if (!parsed.ok) {
      setNotice({ kind: 'error', text: t.backup.errors[parsed.error] });
      return;
    }

    setBusy(true);
    let imported = 0;
    let skipped = 0;
    const failures: string[] = [];
    try {
      const existing = await backupStore.conflicts(parsed.backup.projects);
      for (const bundle of parsed.backup.projects) {
        const choice: ImportMode | 'skip' = existing.has(bundle.project.id) ? await ask(bundle) : 'new';
        if (choice === 'skip') {
          skipped++;
          continue;
        }
        try {
          await backupStore.importBundle(bundle, choice);
          imported++;
        } catch {
          failures.push(fill(t.backup.errors.saveFailed, { name: bundle.project.name }));
        }
      }
    } finally {
      setBusy(false);
      await refresh();
    }
    const summary = fill(t.backup.importedSummary, { imported: String(imported), skipped: String(skipped) });
    setNotice(
      failures.length > 0
        ? { kind: 'error', text: [...failures, summary].join(' ') }
        : { kind: 'info', text: summary },
    );
  };

  return {
    exportProjects,
    importFile,
    busy,
    notice,
    clearNotice: () => setNotice(null),
    conflict,
    chooseConflict,
    remind: !demo && shouldRemind(state, Date.now(), projects.length > 0),
    snoozeReminder: () => update(snooze(loadBackupState(), Date.now())),
  };
}
