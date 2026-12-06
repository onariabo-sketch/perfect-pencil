import { describe, expect, it } from 'vitest';
import { MIN_SUPPORTED_WIDTH, isSupportedWidth } from './viewport';

describe('isSupportedWidth', () => {
  it('rejects smartphone widths', () => {
    expect(isSupportedWidth(375)).toBe(false);
    expect(isSupportedWidth(MIN_SUPPORTED_WIDTH - 1)).toBe(false);
  });

  it('accepts tablet and PC widths', () => {
    expect(isSupportedWidth(MIN_SUPPORTED_WIDTH)).toBe(true);
    expect(isSupportedWidth(1920)).toBe(true);
  });
});
