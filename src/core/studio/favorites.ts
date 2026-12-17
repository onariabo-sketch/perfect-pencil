/**
 * Favourite mannequins: up to 10 bodies the user keeps, the most used ones.
 * Each favourite has its own colour; sketching with that colour on the
 * «Boceto de personajes» layer tells the app which mannequin the sketch is.
 */
import {
  BONE_FRAMES,
  MAX_HEIGHT,
  MIN_HEIGHT,
  SILHOUETTES,
  SOMATOTYPES,
  weightRange,
  type Figure,
} from './mannequin';

export const MAX_FAVORITES = 10;

/** Ten colours far apart from each other, so each sketch is told apart at a glance. */
export const FAVORITE_COLORS = [
  '#e6194b',
  '#3cb44b',
  '#4363d8',
  '#f58231',
  '#911eb4',
  '#00a6a6',
  '#d6249f',
  '#9a6324',
  '#808000',
  '#000075',
] as const;

export type FavoriteBody = Pick<Figure, 'height' | 'weight' | 'somatotype' | 'frame' | 'silhouette'>;

export interface Favorite extends FavoriteBody {
  id: string;
  /** Shown name, e.g. the character's ("Kenji"). */
  name: string;
  /** One of FAVORITE_COLORS. */
  color: string;
  /** Times it was picked to sketch or fitted to a sketch. */
  uses: number;
  /** When it was last used (ms since 1970), to break ties. */
  lastUsed: number;
}

export const bodyOf = (f: FavoriteBody): FavoriteBody => ({
  height: f.height,
  weight: f.weight,
  somatotype: f.somatotype,
  frame: f.frame,
  silhouette: f.silhouette,
});

/** Most used first. */
export const byUse = (a: Favorite, b: Favorite) => b.uses - a.uses || b.lastUsed - a.lastUsed;

/** The favourite that leaves when an 11th is saved: the least used. */
export function leastUsed(list: readonly Favorite[]): Favorite | undefined {
  return [...list].sort(byUse)[list.length - 1];
}

/**
 * Saves a body as a favourite with the first free colour. With 10 already
 * saved, the least used one leaves and its colour is reused.
 */
export function addFavorite(list: readonly Favorite[], id: string, name: string, body: FavoriteBody, now: number): Favorite[] {
  let keep = [...list];
  if (keep.length >= MAX_FAVORITES) {
    const out = leastUsed(keep)!;
    keep = keep.filter((f) => f !== out);
  }
  const used = new Set(keep.map((f) => f.color));
  const color = FAVORITE_COLORS.find((c) => !used.has(c)) ?? FAVORITE_COLORS[0];
  return [...keep, { id, name: name.trim().slice(0, 40) || id, color, ...bodyOf(body), uses: 0, lastUsed: now }];
}

export function noteUse(list: readonly Favorite[], id: string, now: number): Favorite[] {
  return list.map((f) => (f.id === id ? { ...f, uses: f.uses + 1, lastUsed: now } : f));
}

export const removeFavorite = (list: readonly Favorite[], id: string): Favorite[] => list.filter((f) => f.id !== id);

export function renameFavorite(list: readonly Favorite[], id: string, name: string): Favorite[] {
  const clean = name.trim().slice(0, 40);
  return clean ? list.map((f) => (f.id === id ? { ...f, name: clean } : f)) : [...list];
}

/** The favourite a stroke colour belongs to. */
export const favoriteByColor = (list: readonly Favorite[], color: string): Favorite | undefined =>
  list.find((f) => f.color.toLowerCase() === color.toLowerCase());

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Reads saved favourites, dropping anything broken, the most used first. */
export function parseFavorites(v: unknown): Favorite[] {
  if (!Array.isArray(v)) return [];
  const out: Favorite[] = [];
  for (const x of v) {
    if (typeof x !== 'object' || x === null) continue;
    const f = x as Record<string, unknown>;
    if (typeof f.id !== 'string' || !f.id || typeof f.name !== 'string') continue;
    if (!(FAVORITE_COLORS as readonly unknown[]).includes(f.color)) continue;
    if (!isNum(f.height) || f.height < MIN_HEIGHT || f.height > MAX_HEIGHT || !isNum(f.weight)) continue;
    const [lo, hi] = weightRange(f.height);
    if (f.weight < lo || f.weight > hi) continue;
    if (!(SOMATOTYPES as readonly unknown[]).includes(f.somatotype)) continue;
    if (!(BONE_FRAMES as readonly unknown[]).includes(f.frame)) continue;
    if (!(SILHOUETTES as readonly unknown[]).includes(f.silhouette)) continue;
    if (out.some((o) => o.id === f.id || o.color === f.color)) continue;
    out.push(f as unknown as Favorite);
    if (out.length >= MAX_FAVORITES) break;
  }
  return out.map((f) => ({ ...f, uses: isNum(f.uses) ? f.uses : 0, lastUsed: isNum(f.lastUsed) ? f.lastUsed : 0 })).sort(byUse);
}
