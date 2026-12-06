import { useRef, useState, type ChangeEvent } from 'react';
import { engineFor } from '../../core/engine';
import type { Project } from '../../core/project';
import { checkTextFile, decodeText } from '../../core/textFile';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { useSourceText, type SaveStatus } from './useSourceText';
import styles from './SourceEditor.module.css';

interface Props {
  project: Project;
}

interface PendingImport {
  fileName: string;
  text: string;
}

const statusText: Record<SaveStatus, string> = {
  loading: '',
  saving: t.source.saving,
  saved: t.source.saved,
  error: t.source.saveError,
};

/** Paste, type or import the raw script/notes of a project. */
export function SourceEditor({ project }: Props) {
  const { text, setText, status } = useSourceText(project.id);
  const engine = engineFor(project.discipline);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-importing the same file
    if (!file) return;
    setImportError(null);

    const problem = checkTextFile(file);
    if (problem) {
      setImportError(t.source.errors[problem]);
      return;
    }

    let imported: string;
    try {
      imported = decodeText(new Uint8Array(await file.arrayBuffer()));
    } catch {
      setImportError(t.source.errors.readFailed);
      return;
    }

    if (text.trim().length > 0) {
      setPendingImport({ fileName: file.name, text: imported });
    } else {
      setText(imported);
    }
  };

  const confirmReplace = () => {
    if (pendingImport) setText(pendingImport.text);
    setPendingImport(null);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.toolbar}>
        <span className={styles.label}>{t.source.label}</span>
        <span className={styles.engine}>
          {t.source.engineLabel}: {t.source.engines[engine]}
        </span>
        <span className={styles.spacer} />
        <span className={status === 'error' ? `${styles.status} ${styles.error}` : styles.status} aria-live="polite">
          {statusText[status]}
        </span>
        <button type="button" className={styles.button} onClick={() => fileInput.current?.click()}>
          {t.source.importTxt}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".txt,text/plain"
          className={styles.hiddenInput}
          onChange={(e) => void onFile(e)}
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>

      {pendingImport && (
        <div className={styles.notice} role="alertdialog" aria-label={t.source.importTxt}>
          <span>{fill(t.source.replacePrompt, { file: pendingImport.fileName })}</span>
          <button type="button" className={styles.button} onClick={() => setPendingImport(null)}>
            {t.source.cancel}
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={confirmReplace}>
            {t.source.replace}
          </button>
        </div>
      )}

      {importError && (
        <div className={`${styles.notice} ${styles.error}`} role="alert">
          {importError}
        </div>
      )}

      <textarea
        className={styles.textarea}
        aria-label={t.source.label}
        value={text}
        placeholder={t.source.placeholder[engine]}
        disabled={status === 'loading'}
        spellCheck
        lang="es"
        onChange={(e) => {
          setImportError(null);
          setText(e.target.value);
        }}
      />
    </div>
  );
}
