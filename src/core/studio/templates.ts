/**
 * Page templates (task 1.3): B4 and A5 (manga), A4, a vertical webtoon strip
 * and a 16:9 storyboard frame. Every drawing already stores its own width and
 * height, so a template is only the size a blank page starts with: no schema
 * or backup change, and old A4 pages open exactly as before.
 */

import type { Discipline } from '../project';
import type { Drawing } from './types';

export type PageTemplateId = 'b4' | 'a5' | 'a4' | 'strip' | 'wide';

export interface PageSize {
  width: number;
  height: number;
}

/** Page units are tenths of a millimetre for paper sizes (A4 = 2100 × 2970, as before). */
export const PAGE_TEMPLATES: Record<PageTemplateId, PageSize> = {
  b4: { width: 2570, height: 3640 },
  a5: { width: 1480, height: 2100 },
  a4: { width: 2100, height: 2970 },
  /** Webtoon / vertical manhua: one wide, six long. */
  strip: { width: 1600, height: 9600 },
  /** Storyboard frame. */
  wide: { width: 2880, height: 1620 },
};

/** Order shown in the page format selector. */
export const TEMPLATE_IDS: readonly PageTemplateId[] = ['b4', 'a5', 'a4', 'strip', 'wide'];

const DEFAULT_BY_DISCIPLINE: Record<Discipline, PageTemplateId> = {
  manga: 'b4',
  webtoon: 'strip',
  manhua: 'strip',
  comic: 'a4',
  storyboard: 'wide',
};

/** Template a new page of this discipline starts with (storyboard shot sheets included). */
export const defaultTemplate = (discipline: Discipline): PageTemplateId => DEFAULT_BY_DISCIPLINE[discipline];

export const templateSize = (id: PageTemplateId): PageSize => PAGE_TEMPLATES[id];

/** The template whose size the page has; undefined for a size no template uses. */
export function templateOf(page: PageSize): PageTemplateId | undefined {
  return TEMPLATE_IDS.find((id) => PAGE_TEMPLATES[id].width === page.width && PAGE_TEMPLATES[id].height === page.height);
}

/** A page much taller than wide (a webtoon strip) is shown and thumbnailed from its top. */
export const TALL_RATIO = 2;
export const isTall = (page: PageSize) => page.height > page.width * TALL_RATIO;

/** Only a blank page (no strokes on any layer, no Capa Cero) can change shape: nothing gets stretched or cut. */
export const canChangeTemplate = (d: Drawing) => !d.layer0 && d.layers.every((l) => l.strokes.length === 0 && !l.figures?.length && !l.texts?.length);

/** The page with the template's size; unchanged when it has content or already has that size. */
export function setTemplate(d: Drawing, id: PageTemplateId): Drawing {
  const size = PAGE_TEMPLATES[id];
  if (!canChangeTemplate(d) || (d.width === size.width && d.height === size.height)) return d;
  return { ...d, width: size.width, height: size.height };
}
