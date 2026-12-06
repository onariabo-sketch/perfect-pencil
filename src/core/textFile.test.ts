import { describe, expect, it } from 'vitest';
import { MAX_TEXT_FILE_BYTES, checkTextFile, decodeText } from './textFile';

describe('decodeText', () => {
  it('reads UTF-8 and strips the BOM', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Señora Núñez')]);
    expect(decodeText(bytes)).toBe('Señora Núñez');
  });

  it('falls back to Windows-1252 for legacy files', () => {
    // "Año café" in Windows-1252: ñ = 0xF1, é = 0xE9 (invalid as UTF-8).
    const bytes = new Uint8Array([0x41, 0xf1, 0x6f, 0x20, 0x63, 0x61, 0x66, 0xe9]);
    expect(decodeText(bytes)).toBe('Año café');
  });

  it('normalizes Windows and old Mac line endings', () => {
    expect(decodeText(new TextEncoder().encode('a\r\nb\rc'))).toBe('a\nb\nc');
  });
});

describe('checkTextFile', () => {
  it('accepts .txt and text/plain files', () => {
    expect(checkTextFile({ name: 'guion.TXT', type: '', size: 10 })).toBeNull();
    expect(checkTextFile({ name: 'notas', type: 'text/plain', size: 10 })).toBeNull();
  });

  it('rejects other files and oversized ones', () => {
    expect(checkTextFile({ name: 'guion.docx', type: 'application/msword', size: 10 })).toBe('notText');
    expect(checkTextFile({ name: 'big.txt', type: 'text/plain', size: MAX_TEXT_FILE_BYTES + 1 })).toBe('tooLarge');
  });
});
