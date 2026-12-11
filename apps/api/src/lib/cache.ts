interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const store = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL_MS = 60 * 1000;

export async function withCache<T>(
  key: string,
  loader: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS
): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() < hit.expiresAt) {
    return hit.value as T;
  }
  const value = await loader();
  store.set(key, { expiresAt: Date.now() + ttlMs, value });
  return value;
}
