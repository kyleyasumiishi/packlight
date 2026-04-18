import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getCached, setCache, clearCache } from '../utils/offlineCache.js';

// Mock localStorage
const store = new Map<string, string>();
const mockLocalStorage = {
  getItem: vi.fn((key: string) => store.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => { store.set(key, value); }),
  removeItem: vi.fn((key: string) => { store.delete(key); }),
  clear: vi.fn(() => { store.clear(); }),
  get length() { return store.size; },
  key: vi.fn((i: number) => [...store.keys()][i] ?? null),
};
vi.stubGlobal('localStorage', mockLocalStorage);

beforeEach(() => {
  store.clear();
  vi.clearAllMocks();
});

describe('offlineCache', () => {
  it('returns null for uncached endpoint', () => {
    expect(getCached('/api/trips')).toBeNull();
  });

  it('caches and retrieves data', () => {
    const data = { data: [{ id: 1, name: 'Trip' }] };
    setCache('/api/trips', data);

    const cached = getCached<typeof data>('/api/trips');
    expect(cached).not.toBeNull();
    expect(cached!.data).toEqual(data);
    expect(cached!.timestamp).toBeGreaterThan(0);
  });

  it('stores a timestamp with each entry', () => {
    const before = Date.now();
    setCache('/api/trips', { data: [] });
    const after = Date.now();

    const cached = getCached('/api/trips');
    expect(cached!.timestamp).toBeGreaterThanOrEqual(before);
    expect(cached!.timestamp).toBeLessThanOrEqual(after);
  });

  it('overwrites previous cache for same endpoint', () => {
    setCache('/api/trips', { data: 'old' });
    setCache('/api/trips', { data: 'new' });

    const cached = getCached<{ data: string }>('/api/trips');
    expect(cached!.data.data).toBe('new');
  });

  it('caches different endpoints independently', () => {
    setCache('/api/trips', { data: 'trips' });
    setCache('/api/items', { data: 'items' });

    expect(getCached<{ data: string }>('/api/trips')!.data.data).toBe('trips');
    expect(getCached<{ data: string }>('/api/items')!.data.data).toBe('items');
  });

  it('clearCache removes all cached entries', () => {
    setCache('/api/trips', { data: 'a' });
    setCache('/api/items', { data: 'b' });

    clearCache();

    expect(getCached('/api/trips')).toBeNull();
    expect(getCached('/api/items')).toBeNull();
  });

  it('clearCache does not remove non-cache localStorage items', () => {
    store.set('packlight-theme', 'dark');
    setCache('/api/trips', { data: 'a' });

    clearCache();

    expect(store.get('packlight-theme')).toBe('dark');
    expect(getCached('/api/trips')).toBeNull();
  });
});
