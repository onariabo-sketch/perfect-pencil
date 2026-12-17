/**
 * Multi-finger taps on a tablet: two fingers undo, three fingers redo. A tap is
 * short and barely moves; anything else is a pinch/pan and does nothing here.
 * Two fingers held still for a moment are a «hold» (it fits the mannequins to
 * the sketch in «Boceto a muñeco»).
 */
export const TAP_MAX_MS = 350;
export const TAP_MAX_MOVE = 12;
export const HOLD_MIN_MS = 700;
export const HOLD_MAX_MS = 2500;

export interface TouchSession {
  /** Most fingers down at the same time during the gesture. */
  maxFingers: number;
  /** From the first finger down to the last finger up, in ms. */
  duration: number;
  /** Largest distance any finger travelled, in screen px. */
  maxMove: number;
}

export type TapAction = 'undo' | 'redo' | 'hold' | null;

export function classifyTap(s: TouchSession): TapAction {
  if (s.maxMove > TAP_MAX_MOVE) return null;
  if (s.maxFingers === 2 && s.duration >= HOLD_MIN_MS && s.duration <= HOLD_MAX_MS) return 'hold';
  if (s.duration > TAP_MAX_MS) return null;
  if (s.maxFingers === 2) return 'undo';
  if (s.maxFingers === 3) return 'redo';
  return null;
}

/**
 * Whether a finger may draw. Once a pen has been used, fingers only navigate
 * (palm rejection); before that, one finger draws.
 */
export const touchDraws = (penSeen: boolean) => !penSeen;
