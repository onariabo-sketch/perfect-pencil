import type { ReactNode } from 'react';
import { computeColumns, usesDrawers, type LayoutMode, type PanelsOpen, type SideColumn } from '../core/layout';
import { t } from '../i18n';
import { SidePanel } from './SidePanel';
import styles from './Workspace.module.css';

interface Props {
  mode: LayoutMode;
  panels: PanelsOpen;
  onTogglePanel: (side: keyof PanelsOpen) => void;
  /** Canvas content. */
  children?: ReactNode;
  /** Left panel (tree) content. */
  left?: ReactNode;
  /** Right panel (inspector / Tantō) content. */
  right?: ReactNode;
}

const track = (c: SideColumn) => (c.kind === 'percent' ? `${c.value}%` : 'var(--rail-width)');

export function Workspace({ mode, panels, onTogglePanel, children, left, right }: Props) {
  const cols = computeColumns(mode, panels);
  const drawer = usesDrawers(mode);

  return (
    <main
      className={styles.workspace}
      style={{ gridTemplateColumns: `${track(cols.left)} minmax(0, 1fr) ${track(cols.right)}` }}
      data-mode={mode}
    >
      <SidePanel
        side="left"
        title={t.panels.left}
        open={panels.left}
        drawer={drawer}
        onToggle={() => onTogglePanel('left')}
      >
        {left ?? t.panels.emptyLeft}
      </SidePanel>
      <div className={styles.canvas} data-canvas>
        {children ?? <span className={styles.canvasLabel}>{t.canvas.empty}</span>}
      </div>
      <SidePanel
        side="right"
        title={t.panels.right}
        open={panels.right}
        drawer={drawer}
        onToggle={() => onTogglePanel('right')}
      >
        {right ?? t.panels.emptyRight}
      </SidePanel>
    </main>
  );
}
