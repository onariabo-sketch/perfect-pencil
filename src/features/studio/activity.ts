/**
 * Studio routine events for Tantō's companion (strokes and undos). Only the
 * kind and the time travel; nothing of the drawing itself leaves the Studio.
 */
export type StudioActivity = 'stroke' | 'undo';

const bus = new EventTarget();

export function reportActivity(kind: StudioActivity): void {
  bus.dispatchEvent(new CustomEvent<StudioActivity>('activity', { detail: kind }));
}

/** Subscribes to Studio events; returns the unsubscribe function. */
export function onActivity(listener: (kind: StudioActivity, at: number) => void): () => void {
  const handler = (e: Event) => listener((e as CustomEvent<StudioActivity>).detail, Date.now());
  bus.addEventListener('activity', handler);
  return () => bus.removeEventListener('activity', handler);
}
