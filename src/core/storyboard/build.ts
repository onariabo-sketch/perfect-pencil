import { parseScreenplayDetailed } from '../screenplay/parser';
import type { ParsedScene } from '../screenplay/types';
import { generateStoryboard } from './generate';
import type { Storyboard } from './types';

/** Short fingerprint of the source text a storyboard was generated from. */
export function textFingerprint(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${text.length.toString(36)}-${(h >>> 0).toString(36)}`;
}

export type BuildResult =
  | { kind: 'ok'; storyboard: Storyboard; ignoredAfterEnd: number; endMarker?: string }
  /** No headings and no dialogue: the text doesn't look like a script. */
  | { kind: 'noStructure' }
  | { kind: 'empty' };

const withSource = (storyboard: Storyboard, text: string): Storyboard => ({
  ...storyboard,
  sourceFingerprint: textFingerprint(text),
});

/** Script text → storyboard, or why it could not be read as a script. */
export function buildStoryboard(text: string): BuildResult {
  const parsed = parseScreenplayDetailed(text);
  const elements = parsed.scenes.flatMap((s) => s.elements);
  if (elements.length === 0 && parsed.scenes.length === 0) return { kind: 'empty' };
  const structured = parsed.scenes.some((s) => s.heading !== null) || elements.some((e) => e.kind === 'dialogue');
  if (!structured) return { kind: 'noStructure' };
  return {
    kind: 'ok',
    storyboard: withSource(generateStoryboard(parsed.scenes), text),
    ignoredAfterEnd: parsed.ignoredAfterEnd,
    ...(parsed.endMarker ? { endMarker: parsed.endMarker } : {}),
  };
}

/**
 * Fallback for text that isn't a script: one action shot per paragraph
 * (blocks separated by blank lines), or per line when there are no blank lines.
 */
export function storyboardByParagraphs(text: string): Storyboard {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  let blocks = normalized.split(/\n\s*\n/);
  if (blocks.length === 1) blocks = normalized.split('\n');
  const scene: ParsedScene = {
    heading: null,
    elements: blocks
      .map((b) => b.trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      .map((t) => ({ kind: 'action' as const, text: t })),
  };
  return withSource(generateStoryboard(scene.elements.length ? [scene] : []), text);
}

/** True when the text changed since the storyboard was generated from it. */
export function isStale(storyboard: Storyboard | undefined, text: string): boolean {
  return storyboard?.sourceFingerprint !== undefined && storyboard.sourceFingerprint !== textFingerprint(text);
}
