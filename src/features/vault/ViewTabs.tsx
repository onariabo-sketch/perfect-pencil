import { t } from '../../i18n';
import styles from './SourceEditor.module.css';

export type ViewTab = 'text' | 'shots';
const TABS: readonly ViewTab[] = ['text', 'shots'];

export function ViewTabs({ value, onChange }: { value: ViewTab; onChange: (tab: ViewTab) => void }) {
  return (
    <div className={styles.tabs} role="tablist" aria-label={t.storyboard.tabsLabel}>
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={tab === value}
          className={tab === value ? `${styles.tab} ${styles.tabActive}` : styles.tab}
          onClick={() => onChange(tab)}
        >
          {t.storyboard.tabs[tab]}
        </button>
      ))}
    </div>
  );
}
