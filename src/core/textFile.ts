/** Maximum size accepted for imported text files. */
export const MAX_TEXT_FILE_BYTES = 1024 * 1024;

export type TextFileError = 'notText' | 'tooLarge';

/** Accepts .txt files (or any text/plain file) up to the size limit. */
export function checkTextFile(file: { name: string; type: string; size: number }): TextFileError | null {
  const isText = file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt');
  if (!isText) return 'notText';
  if (file.size > MAX_TEXT_FILE_BYTES) return 'tooLarge';
  return null;
}

/**
 * Decodes file bytes: UTF-16 when the file starts with its byte-order mark
 * (Word's "Unicode text"), otherwise UTF-8, falling back to Windows-1252
 * (common for Spanish text saved by older Windows editors). Strips the BOM and
 * normalizes line endings to \n.
 */
export function decodeText(bytes: Uint8Array): string {
  const utf16 =
    bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : null;
  let text: string;
  if (utf16) {
    text = new TextDecoder(utf16).decode(bytes);
  } else {
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder('windows-1252').decode(bytes);
    }
  }
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}
