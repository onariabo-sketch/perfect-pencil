import { t } from '../../i18n';
import styles from './SourceEditor.module.css';

/** "text" is the source; "engine" is the view of the discipline's engine. */
export type ViewTab = 'text' | 'engine';

interface Props {
  value: ViewTab;
  onChange: (tab: ViewTab) => void;
  engineLabel: string;
}

export function ViewTabs({ value, onChange, engineLabel }: Props) {
  const tabs: [ViewTab, string][] = [
    ['text', t.storyboard.tabs.text],
    ['engine', engineLabel],
  ];
  return (
    <div className={styles.tabs} role="tablist" aria-label={t.storyboard.tabsLabel}>
      {tabs.map(([tab, label]) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={tab === value}
          className={tab === value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
          onClick={() => onChange(tab)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
