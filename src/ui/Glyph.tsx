import type { ReactElement } from 'react';

/**
 * The app's own tool symbols, drawn simply so each one says what the tool
 * does (no icon library, no emoji). 24 × 24, in the current text colour.
 */
export type GlyphName =
  | 'brush'
  | 'eraser'
  | 'layer0'
  | 'perspective'
  | 'ruler'
  | 'figures'
  | 'sketch'
  | 'lettering'
  | 'record'
  | 'undo'
  | 'redo'
  | 'fit'
  | 'clear'
  | 'grip'
  | 'swap'
  | 'settings'
  | 'themeAuto'
  | 'themeDay'
  | 'themeNight';

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function Glyph({ name, size = 20 }: { name: GlyphName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {SHAPES[name]}
    </svg>
  );
}

const SHAPES: Record<GlyphName, ReactElement> = {
  // A G-pen nib, like the icon's.
  brush: (
    <>
      <path d="M14 3 L21 10 L12 19 L5 19 L5 12 Z" {...line} />
      <path d="M5 19 L10.5 13.5" {...line} />
      <circle cx="12.5" cy="11.5" r="1.4" {...line} />
    </>
  ),
  // A slanted eraser block with the line it erased.
  eraser: (
    <>
      <path d="M4 15 L13 6 L19 12 L12 19 L8 19 Z" {...line} />
      <path d="M8.5 10.5 L14.5 16.5" {...line} />
      <path d="M14 20 L21 20" {...line} />
    </>
  ),
  // A manga page split into panels.
  layer0: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="1.5" {...line} />
      <path d="M4 10 L20 9 M12 9.5 L11 21" {...line} />
    </>
  ),
  // Lines running to a vanishing point on the horizon.
  perspective: (
    <>
      <path d="M2 9 L22 9" {...line} />
      <path d="M12 9 L3 21 M12 9 L9 21 M12 9 L15 21 M12 9 L21 21" {...line} />
      <circle cx="12" cy="9" r="1.3" fill="currentColor" />
    </>
  ),
  // A straight rule with marks.
  ruler: (
    <>
      <path d="M3 16 L16 3 L21 8 L8 21 Z" {...line} />
      <path d="M7 12 L9 14 M10 9 L11.5 10.5 M13 6 L15 8" {...line} />
    </>
  ),
  // A posable wooden figure.
  figures: (
    <>
      <circle cx="12" cy="4.5" r="2.2" {...line} />
      <path d="M12 7 L12 14 M7 10 L12 8.5 L17 10 M12 14 L8.5 21 M12 14 L15.5 21" {...line} />
    </>
  ),
  // A loose sketch line that turns into a figure.
  sketch: (
    <>
      <path d="M3 18 C 5 14, 7 20, 9 16 S 12 12, 13 14" {...line} strokeDasharray="2 1.6" />
      <circle cx="18" cy="6" r="1.8" {...line} />
      <path d="M18 8 L18 13 M15.5 10 L20.5 10 M18 13 L16 17 M18 13 L20 17" {...line} />
    </>
  ),
  // A speech balloon with two lines of text.
  lettering: (
    <>
      <path d="M12 3.5 C 17.5 3.5, 21 6.5, 21 10 S 17.5 16.5, 12 16.5 C 11 16.5, 10 16.4, 9.2 16.2 L 5 20 L 6.2 14.6 C 4.2 13.4, 3 11.8, 3 10 C 3 6.5, 6.5 3.5, 12 3.5 Z" {...line} />
      <path d="M8 8.8 L16 8.8 M8 11.6 L13.5 11.6" {...line} />
    </>
  ),
  // A camera lens with the recording dot.
  record: (
    <>
      <circle cx="12" cy="12" r="8.5" {...line} />
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
    </>
  ),
  undo: <path d="M9 7 L4 11 L9 15 M4 11 L14 11 C 18 11, 20 13.5, 20 16.5 S 18 21, 15 21" {...line} />,
  redo: <path d="M15 7 L20 11 L15 15 M20 11 L10 11 C 6 11, 4 13.5, 4 16.5 S 6 21, 9 21" {...line} />,
  // Four corners closing in on the page.
  fit: (
    <path
      d="M4 9 L4 4 L9 4 M15 4 L20 4 L20 9 M20 15 L20 20 L15 20 M9 20 L4 20 L4 15 M8 8 L16 8 L16 16 L8 16 Z"
      {...line}
    />
  ),
  // An empty page being cleared.
  clear: (
    <>
      <path d="M5 7 L19 7 M10 7 L10 4.5 L14 4.5 L14 7 M7 7 L8 20 L16 20 L17 7" {...line} />
      <path d="M10.5 11 L10.5 16.5 M13.5 11 L13.5 16.5" {...line} />
    </>
  ),
  grip: (
    <>
      <circle cx="7" cy="12" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="17" cy="12" r="1.4" fill="currentColor" />
    </>
  ),
  // The bar moving to the other hand.
  swap: <path d="M4 8 L19 8 M15 4 L19 8 L15 12 M20 16 L5 16 M9 12 L5 16 L9 20" {...line} />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" {...line} />
      <path
        d="M12 2.5 L12 5 M12 19 L12 21.5 M2.5 12 L5 12 M19 12 L21.5 12 M5.3 5.3 L7 7 M17 17 L18.7 18.7 M5.3 18.7 L7 17 M17 7 L18.7 5.3"
        {...line}
      />
    </>
  ),
  // Half sun, half moon: follows the device.
  themeAuto: (
    <>
      <circle cx="12" cy="12" r="7" {...line} />
      <path d="M12 5 A 7 7 0 0 1 12 19 Z" fill="currentColor" />
    </>
  ),
  themeDay: (
    <>
      <circle cx="12" cy="12" r="4" {...line} />
      <path
        d="M12 2.5 L12 4.5 M12 19.5 L12 21.5 M2.5 12 L4.5 12 M19.5 12 L21.5 12 M5.3 5.3 L6.7 6.7 M17.3 17.3 L18.7 18.7 M5.3 18.7 L6.7 17.3 M17.3 6.7 L18.7 5.3"
        {...line}
      />
    </>
  ),
  themeNight: <path d="M19 15 A 8 8 0 1 1 10 4 A 6.5 6.5 0 0 0 19 15 Z" {...line} />,
};
