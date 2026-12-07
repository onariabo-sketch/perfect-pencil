import { newId } from '../id';
import { stripNotes } from '../screenplay/notes';
import { textFingerprint } from '../fingerprint';
import { parseScreenplayDetailed } from '../screenplay/parser';
import type { ParsedScene } from '../screenplay/types';
import { DEFAULT_TENSION, type Narrative, type NarrativeScene, type TemplateId } from './types';

export const MAX_TITLE_LENGTH = 60;

function truncate(text: string, max = MAX_TITLE_LENGTH): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function scene(title: string, summary: string): NarrativeScene {
  return { id: newId(), title, summary, tension: DEFAULT_TENSION };
}

function fromScreenplay(parsed: ParsedScene[]): NarrativeScene[] {
  return parsed.map((s) => {
    const summary = s.elements
      .map((el) => {
        switch (el.kind) {
          case 'action':
          case 'insert':
            return el.text;
          case 'dialogue':
            return `${el.line.character}: ${el.line.text}`;
          default:
            return '';
        }
      })
      .filter(Boolean)
      .join('\n');
    const title = s.heading ?? truncate(summary.split('\n')[0] ?? '');
    return scene(title, summary);
  });
}

/** Messy notes: one scene per paragraph; a short first line becomes the title. */
function fromParagraphs(text: string): NarrativeScene[] {
  return stripNotes(text)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const [first = '', ...rest] = paragraph.split('\n').map((l) => l.trim());
      if (rest.length > 0 && first.length <= MAX_TITLE_LENGTH) {
        return scene(first.replace(/^[-*#•\d.)\s]+/, '') || first, rest.join('\n'));
      }
      const sentence = paragraph.match(/^[^.!?…]+[.!?…]?/)?.[0] ?? paragraph;
      return scene(truncate(sentence.trim()), paragraph);
    });
}

/**
 * Scene cards from the project's source text. Screenplay-formatted text uses
 * its scene headings; anything else is split into paragraphs.
 */
export function extractScenes(text: string): NarrativeScene[] {
  return buildNarrative(text, 'threeAct').narrative.scenes;
}

export interface NarrativeBuild {
  narrative: Narrative;
  /** No scene headings were found, so each paragraph became a scene. */
  byParagraphs: boolean;
  /** Lines left out after a final transition (notes, comments). */
  ignoredAfterEnd: number;
}

export function buildNarrative(text: string, templateId: TemplateId): NarrativeBuild {
  const parsed = parseScreenplayDetailed(text);
  const hasHeadings = parsed.scenes.some((s) => s.heading !== null);
  const scenes = hasHeadings ? fromScreenplay(parsed.scenes) : fromParagraphs(text);
  return {
    narrative: { templateId, scenes, sourceFingerprint: textFingerprint(text) },
    byParagraphs: !hasHeadings,
    ignoredAfterEnd: hasHeadings ? parsed.ignoredAfterEnd : 0,
  };
}

export function generateNarrative(text: string, templateId: TemplateId): Narrative {
  return buildNarrative(text, templateId).narrative;
}

/** True when the text changed since the scenes were generated from it. */
export function isNarrativeStale(narrative: Narrative | undefined, text: string): boolean {
  return Boolean(narrative?.sourceFingerprint) && narrative!.sourceFingerprint !== textFingerprint(text);
}
