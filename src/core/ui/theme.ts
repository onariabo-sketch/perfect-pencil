/**
 * Day and night versions of the interface. Both use the icon's palette: the
 * day version is the white block in daylight; the night version is the same
 * block under a desk lamp, with ink-dark panels and the same gold and jade.
 */
export const THEME_CHOICES = ['auto', 'day', 'night'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type Theme = 'day' | 'night';

export const DEFAULT_THEME: ThemeChoice = 'auto';

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === 'string' && (THEME_CHOICES as readonly string[]).includes(value);
}

/** «Automática» follows the device; the other two are fixed. */
export function resolveTheme(choice: ThemeChoice, deviceIsDark: boolean): Theme {
  if (choice === 'auto') return deviceIsDark ? 'night' : 'day';
  return choice;
}

/** The top bar button cycles Automática → Día → Noche. */
export function nextTheme(choice: ThemeChoice): ThemeChoice {
  const i = THEME_CHOICES.indexOf(choice);
  return THEME_CHOICES[(i + 1) % THEME_CHOICES.length] ?? DEFAULT_THEME;
}

/** Colour of the browser and system bars for each version (matches --bar-top in styles.css). */
export const THEME_BAR_COLOR: Record<Theme, string> = {
  day: '#f4f3ef',
  night: '#1f2123',
};

/**
 * The icon for each version, still and animated (files in public/). The
 * installed app's icon stays the day one: the manifest can't follow the theme.
 */
export const THEME_ICON: Record<Theme, { still: string; animated: string }> = {
  day: { still: '/favicon.svg', animated: '/icon-animated.svg' },
  night: { still: '/favicon-night.svg', animated: '/icon-animated-night.svg' },
};
