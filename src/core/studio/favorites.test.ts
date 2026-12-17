import { describe, expect, it } from 'vitest';
import {
  addFavorite,
  FAVORITE_COLORS,
  favoriteByColor,
  leastUsed,
  MAX_FAVORITES,
  parseFavorites,
  removeFavorite,
  renameFavorite,
  noteUse,
  type Favorite,
} from './favorites';

const body = { height: 175, weight: 70, somatotype: 'meso', frame: 'medium', silhouette: 'neutral' } as const;

const fill = (n: number) => {
  let list: Favorite[] = [];
  for (let i = 0; i < n; i++) list = addFavorite(list, `f${i}`, `Fav ${i}`, body, i);
  return list;
};

describe('favourite mannequins', () => {
  it('gives each favourite its own colour', () => {
    const list = fill(MAX_FAVORITES);
    expect(new Set(list.map((f) => f.color)).size).toBe(MAX_FAVORITES);
    expect(list.every((f) => (FAVORITE_COLORS as readonly string[]).includes(f.color))).toBe(true);
  });

  it('keeps ten at most, dropping the least used and reusing its colour', () => {
    let list = fill(MAX_FAVORITES);
    for (const f of list) if (f.id !== 'f3') list = noteUse(list, f.id, 100);
    expect(leastUsed(list)?.id).toBe('f3');
    const gone = list.find((f) => f.id === 'f3')!.color;
    list = addFavorite(list, 'new', 'Nuevo', body, 200);
    expect(list).toHaveLength(MAX_FAVORITES);
    expect(list.some((f) => f.id === 'f3')).toBe(false);
    expect(list.find((f) => f.id === 'new')!.color).toBe(gone);
  });

  it('counts uses, renames, removes and finds by colour', () => {
    let list = fill(3);
    list = noteUse(list, 'f1', 50);
    expect(list.find((f) => f.id === 'f1')).toMatchObject({ uses: 1, lastUsed: 50 });
    list = renameFavorite(list, 'f1', '  Kenji  ');
    expect(list.find((f) => f.id === 'f1')!.name).toBe('Kenji');
    expect(renameFavorite(list, 'f1', '   ').find((f) => f.id === 'f1')!.name).toBe('Kenji');
    const c = list.find((f) => f.id === 'f2')!.color;
    expect(favoriteByColor(list, c.toUpperCase())?.id).toBe('f2');
    list = removeFavorite(list, 'f2');
    expect(favoriteByColor(list, c)).toBeUndefined();
  });

  it('reads saved favourites, most used first, and drops broken ones', () => {
    const list = noteUse(fill(3), 'f2', 10);
    const saved = JSON.parse(JSON.stringify([...list, { id: 'bad', name: 'x', color: '#123456' }, 7, null]));
    const read = parseFavorites(saved);
    expect(read.map((f) => f.id)).toEqual(['f2', 'f1', 'f0']);
    expect(parseFavorites('nope')).toEqual([]);
    expect(parseFavorites([{ ...list[0], weight: 900 }])).toEqual([]);
  });
});
