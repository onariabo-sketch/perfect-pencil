/** Placement of the floating tool pill in tablet mode (left- or right-handed). */
export interface PillPlacement {
  side: 'left' | 'right';
  /** Vertical centre as a share of the canvas height, 0–1. */
  y: number;
}

export const DEFAULT_PILL: PillPlacement = { side: 'right', y: 0.5 };

/** Keeps the pill inside the canvas: its centre stays within this margin of the edges. */
export const PILL_EDGE = 0.12;

export const clampPillY = (y: number) => Math.min(1 - PILL_EDGE, Math.max(PILL_EDGE, y));

export function parsePill(raw: string | null): PillPlacement {
  try {
    const v = JSON.parse(raw ?? '') as Partial<PillPlacement>;
    if ((v.side === 'left' || v.side === 'right') && typeof v.y === 'number' && Number.isFinite(v.y)) {
      return { side: v.side, y: clampPillY(v.y) };
    }
  } catch {
    // Fall through to the default.
  }
  return DEFAULT_PILL;
}
