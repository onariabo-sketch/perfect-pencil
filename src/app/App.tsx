import { isSupportedWidth } from '../core/viewport';
import { useViewportWidth } from '../core/useViewportWidth';
import { TopBar } from './TopBar';
import { UnsupportedDevice } from './UnsupportedDevice';
import styles from './App.module.css';

export function App() {
  const width = useViewportWidth();

  if (!isSupportedWidth(width)) {
    return <UnsupportedDevice />;
  }

  return (
    <div className={styles.shell}>
      <TopBar />
      <main className={styles.workspace} />
    </div>
  );
}
