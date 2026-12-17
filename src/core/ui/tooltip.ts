/**
 * When and where a tool's label appears (src/ui/Tooltips.tsx draws it).
 *
 * With a mouse or pen, the label shows after a short pause on the icon. If the
 * person keeps passing over the same icon, the icon reacts: the label comes
 * at once and the icon gives a small pulse, so a hesitant hand gets the answer
 * without having to stop. On a touch screen there is no hover, so a long press
 * shows the label instead of pressing the button.
 */

/** Pause before the label of a first pass appears. */
export const FIRST_PASS_DELAY_MS = 650;
/** Passes over the same icon within this window count as «again and again». */
export const REPEAT_WINDOW_MS = 8000;
/** Passes that make the icon react (show at once, with a pulse). */
export const REPEAT_PASSES = 2;
/** Hold needed on a touch screen. */
export const LONG_PRESS_MS = 450;
/** A finger that moves this far is dragging, not holding. */
export const LONG_PRESS_SLOP_PX = 10;

export interface PassDecision {
  /** Time to wait before showing the label. */
  delay: number;
  /** Whether the icon should pulse to show it noticed. */
  react: boolean;
  /** Pass times to keep for this icon. */
  passes: number[];
}

/** Records a new pass over an icon and decides how its label appears. */
export function onPass(previous: readonly number[], now: number): PassDecision {
  const passes = [...previous.filter((p) => now - p < REPEAT_WINDOW_MS), now];
  const react = passes.length >= REPEAT_PASSES;
  return { delay: react ? 0 : FIRST_PASS_DELAY_MS, react, passes };
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TipPlacement {
  left: number;
  top: number;
  /** Where the bubble sits relative to the icon. */
  side: 'above' | 'below';
}

const GAP = 8;
const MARGIN = 6;

/**
 * Places the label above the icon, centred, inside the window. It goes below
 * when there is no room above (for example, icons in the top bar).
 */
export function placeTip(
  anchor: Rect,
  tip: { width: number; height: number },
  view: { width: number; height: number },
): TipPlacement {
  const centre = anchor.left + anchor.width / 2;
  const maxLeft = Math.max(MARGIN, view.width - tip.width - MARGIN);
  const left = Math.min(maxLeft, Math.max(MARGIN, centre - tip.width / 2));
  const above = anchor.top - GAP - tip.height;
  if (above >= MARGIN) return { left, top: above, side: 'above' };
  const below = anchor.top + anchor.height + GAP;
  return { left, top: Math.min(below, Math.max(MARGIN, view.height - tip.height - MARGIN)), side: 'below' };
}
