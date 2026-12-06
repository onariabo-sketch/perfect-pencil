/** Minimum viewport width (px) supported: tablets and PCs only, no smartphones. */
export const MIN_SUPPORTED_WIDTH = 768;

export function isSupportedWidth(width: number): boolean {
  return width >= MIN_SUPPORTED_WIDTH;
}
