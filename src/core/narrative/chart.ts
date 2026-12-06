import { MAX_TENSION } from './types';

export interface ChartGeometry {
  /** Horizontal center of the first card, in px. */
  firstX: number;
  /** Distance between card centers, in px. */
  pitch: number;
  /** Plot area top and height, in px. */
  top: number;
  height: number;
}

export const xForSlot = (slot: number, g: ChartGeometry) => g.firstX + slot * g.pitch;
export const yForTension = (tension: number, g: ChartGeometry) =>
  g.top + ((MAX_TENSION - tension) / MAX_TENSION) * g.height;

/** SVG path for the tension curve, one point per scene card. */
export function tensionPath(tensions: readonly number[], g: ChartGeometry): string {
  return tensions
    .map((t, i) => `${i === 0 ? 'M' : 'L'}${xForSlot(i, g)} ${yForTension(t, g)}`)
    .join(' ');
}
