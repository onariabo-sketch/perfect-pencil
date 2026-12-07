import { useLayoutEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { engineFor } from '../../core/engine';
import type { Project } from '../../core/project';
import { toggleNote } from '../../core/screenplay/notes';
import { checkTextFile, decodeText } from '../../core/textFile';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { SaveIndicator } from './SaveIndicator';
import type { SourceTextState } from './useSourceText';
import styles from './SourceEditor.module.css';

interface Props {
  project: Project;
  source: SourceTextState;
  /** View tabs shown in place of the label (storyboard projects). */
  tabs?: ReactNode;
  /** Called with the new text after a paste or an import (auto-generation). */
  onBulkText?: (text: string) => void;
  /** Messages from the engine shown under the toolbar. */
  notices?: ReactNode;
}

interface PendingImport {
  fileName: string;
  text: string;
}

/** Paste, type or import the raw script/notes of a project. */
export function SourceEditor({ project, source, tabs, onBulkText, notices }: Props) {
  const { text, setText, status } = source;
  const engine = engineFor(project.discipline);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const pasted = useRef(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<[number, number] | null>(null);

  // Keep the marked block selected after the text is replaced.
  useLayoutEffect(() => {
    const sel = pendingSelection.current;
    if (!sel || !textarea.current) return;
    pendingSelection.current = null;
    textarea.current.focus();
    textarea.current.setSelectionRange(sel[0], sel[1]);
  }, [text]);

  const markNote = () => {
    const el = textarea.current;
    if (!el) return;
    const edit = toggleNote(text, el.selectionStart, el.selectionEnd);
    pendingSelection.current = [edit.selectionStart, edit.selectionEnd];
    setText(edit.text);
  };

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
      onBulkText?.(imported);
    }
  };

  const confirmReplace = () => {
    if (pendingImport) {
      setText(pendingImport.text);
      onBulkText?.(pendingImport.text);
    }
    setPendingImport(null);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.toolbar}>
        {tabs ?? <span className={styles.label}>{t.source.label}</span>}
        <span className={styles.spacer} />
        <SaveIndicator status={status} />
        <button
          type="button"
          className={styles.button}
          onClick={markNote}
          disabled={status === 'loading' || !text.trim()}
          title={t.source.markNoteHint}
        >
          {t.source.markNote}
        </button>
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

      {notices}

      {importError && (
        <div className={`${styles.notice} ${styles.error}`} role="alert">
          {importError}
        </div>
      )}

      <textarea
        ref={textarea}
        className={styles.textarea}
        aria-label={t.source.label}
        value={text}
        placeholder={t.source.placeholder[engine]}
        disabled={status === 'loading'}
        spellCheck
        lang="es"
        onPaste={() => {
          pasted.current = true;
        }}
        onChange={(e) => {
          setImportError(null);
          setText(e.target.value);
          if (pasted.current) {
            pasted.current = false;
            onBulkText?.(e.target.value);
          }
        }}
      />
    </div>
  );
}
