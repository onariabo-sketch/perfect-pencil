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
 * Decodes file bytes as UTF-8, falling back to Windows-1252 (common for
 * Spanish text saved by older Windows editors). Strips the BOM and normalizes
 * line endings to \n.
 */
export function decodeText(bytes: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}
