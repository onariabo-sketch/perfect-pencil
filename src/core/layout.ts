/**
 * Adaptive studio layout by hardware (spec: adaptive_studio_layout).
 * Dual-screen mode is out of scope for now.
 */
export type LayoutMode = 'pcOnly' | 'pcWithScreenlessTablet' | 'tabletOnly';

export const LAYOUT_MODES: readonly LayoutMode[] = [
  'pcOnly',
  'pcWithScreenlessTablet',
  'tabletOnly',
];

export const DEFAULT_LAYOUT_MODE: LayoutMode = 'pcOnly';

/** Canvas share (% of workspace width) with both side panels open. */
export const CANVAS_SHARE: Record<LayoutMode, number> = {
  pcOnly: 55, // spec: 50–55 %
  pcWithScreenlessTablet: 75, // spec: 75 %
  tabletOnly: 94, // spec: 92–95 %
};

/**
 * In tablet mode the side panels never take canvas space: they live as thin
 * edge rails and open as drawers over the canvas.
 */
export function usesDrawers(mode: LayoutMode): boolean {
  return mode === 'tabletOnly';
}

export interface PanelsOpen {
  left: boolean;
  right: boolean;
}

export function defaultPanelsOpen(mode: LayoutMode): PanelsOpen {
  const open = !usesDrawers(mode);
  return { left: open, right: open };
}

/** A side column is either a percentage of the workspace or a collapsed rail. */
export type SideColumn = { kind: 'percent'; value: number } | { kind: 'rail' };

export interface Columns {
  left: SideColumn;
  right: SideColumn;
  /** Canvas share in %, ignoring the fixed-width rails of collapsed panels. */
  canvasPercent: number;
}

/**
 * Column widths for a mode. With both panels open the canvas gets exactly its
 * mode share; a collapsed panel becomes a rail and the canvas absorbs its space.
 */
export function computeColumns(mode: LayoutMode, panels: PanelsOpen): Columns {
  const canvas = CANVAS_SHARE[mode];
  const sideShare = (100 - canvas) / 2;

  if (usesDrawers(mode)) {
    const edge: SideColumn = { kind: 'percent', value: sideShare };
    return { left: edge, right: edge, canvasPercent: canvas };
  }

  const left: SideColumn = panels.left ? { kind: 'percent', value: sideShare } : { kind: 'rail' };
  const right: SideColumn = panels.right ? { kind: 'percent', value: sideShare } : { kind: 'rail' };
  const used = [left, right].reduce((sum, c) => sum + (c.kind === 'percent' ? c.value : 0), 0);
  return { left, right, canvasPercent: 100 - used };
}

export function isLayoutMode(value: unknown): value is LayoutMode {
  return typeof value === 'string' && (LAYOUT_MODES as readonly string[]).includes(value);
}
