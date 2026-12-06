import type { ReactNode } from 'react';
import { t } from '../i18n';
import styles from './SidePanel.module.css';

type Side = 'left' | 'right';

interface Props {
  side: Side;
  title: string;
  open: boolean;
  /** Tablet mode: the panel opens as a drawer over the canvas. */
  drawer: boolean;
  onToggle: () => void;
  children: ReactNode;
}

const arrow = (side: Side, open: boolean) =>
  (side === 'left') === open ? '‹' : '›';

export function SidePanel({ side, title, open, drawer, onToggle, children }: Props) {
  const toggle = (
    <button
      type="button"
      className={styles.toggle}
      onClick={onToggle}
      aria-expanded={open}
      aria-label={`${open ? t.panels.close : t.panels.open}: ${title}`}
      title={title}
    >
      {arrow(side, open)}
    </button>
  );

  const body = (
    <section
      className={drawer ? `${styles.panel} ${styles.drawer} ${styles[side]}` : styles.panel}
      aria-label={title}
    >
      <header className={styles.header}>
        {side === 'right' && toggle}
        <h2 className={styles.title}>{title}</h2>
        {side === 'left' && toggle}
      </header>
      <div className={styles.content}>{children}</div>
    </section>
  );

  if (drawer) {
    return (
      <>
        <div className={styles.rail}>{!open && toggle}</div>
        {open && body}
      </>
    );
  }

  return open ? body : <div className={styles.rail}>{toggle}</div>;
}
