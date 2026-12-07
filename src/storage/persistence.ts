/** Whether the browser keeps our IndexedDB data even under storage pressure. */
export type PersistenceStatus = 'granted' | 'denied' | 'unsupported';

const storage = (): StorageManager | undefined =>
  typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function'
    ? navigator.storage
    : undefined;

/** Asks once for persistent storage (browsers may decide without a prompt). */
export async function requestPersistence(): Promise<PersistenceStatus> {
  const s = storage();
  if (!s) return 'unsupported';
  try {
    return (await s.persist()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function persistenceStatus(): Promise<PersistenceStatus> {
  const s = storage();
  if (!s || typeof s.persisted !== 'function') return 'unsupported';
  try {
    return (await s.persisted()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
