import type { ChartGeometry } from '../../core/narrative/chart';

export const CARD_WIDTH = 220;
export const CARD_GAP = 16;
export const PAD_X = 16;
export const CHART_HEIGHT = 200;

export const geometry: ChartGeometry = {
  firstX: PAD_X + CARD_WIDTH / 2,
  pitch: CARD_WIDTH + CARD_GAP,
  top: 16,
  height: CHART_HEIGHT - 40,
};

export const trackWidth = (count: number) =>
  PAD_X * 2 + Math.max(1, count) * CARD_WIDTH + Math.max(0, count - 1) * CARD_GAP;
