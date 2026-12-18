import { useEffect, useState } from 'react';
import { resolveTheme, THEME_BAR_COLOR, THEME_ICON, type Theme, type ThemeChoice } from '../core/ui/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function deviceIsDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;
}

/**
 * Puts the day or night version on the page, colours the system bar to match
 * and shows the matching icon in the browser tab.
 */
export function applyTheme(choice: ThemeChoice): void {
  const theme = resolveTheme(choice, deviceIsDark());
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BAR_COLOR[theme]);
  document.querySelector('link[rel="icon"]')?.setAttribute('href', THEME_ICON[theme].still);
}

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'night' ? 'night' : 'day';
}

/** The version on the page now, updated whenever it changes. */
export function useTheme(): Theme {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(currentTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

/** While the choice is automatic, follows the device when it switches between day and night. */
export function followDevice(choice: ThemeChoice): () => void {
  if (choice !== 'auto' || typeof matchMedia !== 'function') return () => {};
  const query = matchMedia(DARK_QUERY);
  const onChange = () => applyTheme('auto');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
