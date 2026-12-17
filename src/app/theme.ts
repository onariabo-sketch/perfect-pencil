import { resolveTheme, THEME_BAR_COLOR, type ThemeChoice } from '../core/ui/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function deviceIsDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;
}

/** Puts the day or night version on the page and colours the system bar to match. */
export function applyTheme(choice: ThemeChoice): void {
  const theme = resolveTheme(choice, deviceIsDark());
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BAR_COLOR[theme]);
}

/** While the choice is automatic, follows the device when it switches between day and night. */
export function followDevice(choice: ThemeChoice): () => void {
  if (choice !== 'auto' || typeof matchMedia !== 'function') return () => {};
  const query = matchMedia(DARK_QUERY);
  const onChange = () => applyTheme('auto');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
