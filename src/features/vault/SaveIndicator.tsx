import { t } from '../../i18n';
import type { SaveStatus } from './useAutosave';
import styles from './SourceEditor.module.css';

const text: Record<SaveStatus, string> = {
  loading: '',
  saving: t.source.saving,
  saved: t.source.saved,
  error: t.source.saveError,
};

export function SaveIndicator({ status }: { status: SaveStatus }) {
  return (
    <span className={status === 'error' ? `${styles.status} ${styles.error}` : styles.status} aria-live="polite">
      {text[status]}
    </span>
  );
}
