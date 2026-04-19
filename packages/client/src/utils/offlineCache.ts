const CACHE_PREFIX = 'packlight-cache:';
const MAX_CACHE_SIZE = 4 * 1024 * 1024; // 4MB — leave headroom under 5MB localStorage limit

interface CacheEntry<T = unknown> {
  data: T;
  timestamp: number;
}

export function getCached<T>(endpoint: string): CacheEntry<T> | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + endpoint);
    if (!raw) return null;
    return JSON.parse(raw) as CacheEntry<T>;
  } catch {
    return null;
  }
}

export function setCache<T>(endpoint: string, data: T): void {
  const entry: CacheEntry<T> = { data, timestamp: Date.now() };
  try {
    const json = JSON.stringify(entry);
    // If this single entry exceeds the budget, don't cache it
    if (json.length > MAX_CACHE_SIZE) return;

    evictIfNeeded(json.length);
    localStorage.setItem(CACHE_PREFIX + endpoint, json);
  } catch {
    // localStorage full or unavailable — silently skip
  }
}

export function clearCache(): void {
  try {
    const keys = getAllCacheKeys();
    for (const key of keys) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

function getAllCacheKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(CACHE_PREFIX)) {
      keys.push(key);
    }
  }
  return keys;
}

function evictIfNeeded(incomingSize: number): void {
  const keys = getAllCacheKeys();
  if (keys.length === 0) return;

  // Estimate current cache size
  let totalSize = 0;
  const entries: { key: string; size: number; timestamp: number }[] = [];

  for (const key of keys) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    const size = raw.length;
    totalSize += size;
    try {
      const parsed = JSON.parse(raw) as CacheEntry;
      entries.push({ key, size, timestamp: parsed.timestamp });
    } catch {
      // Corrupted entry — remove it
      localStorage.removeItem(key);
      totalSize -= size;
    }
  }

  // Evict oldest entries until we have room
  if (totalSize + incomingSize <= MAX_CACHE_SIZE) return;

  entries.sort((a, b) => a.timestamp - b.timestamp); // oldest first
  for (const entry of entries) {
    localStorage.removeItem(entry.key);
    totalSize -= entry.size;
    if (totalSize + incomingSize <= MAX_CACHE_SIZE) break;
  }
}
