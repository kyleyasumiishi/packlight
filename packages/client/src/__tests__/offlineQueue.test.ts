import { describe, it, expect, beforeEach, vi } from 'vitest';
import { enqueue, getQueueLength } from '../utils/offlineQueue.js';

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

// Mock crypto.randomUUID
vi.stubGlobal('crypto', { randomUUID: () => Math.random().toString(36) });

beforeEach(() => {
  store.clear();
  vi.clearAllMocks();
});

describe('offlineQueue', () => {
  it('starts with empty queue', () => {
    expect(getQueueLength()).toBe(0);
  });

  it('enqueues a mutation', () => {
    enqueue('/api/trips/1/lists/2/list-items/3', 'PUT', '{"isPacked":true}');
    expect(getQueueLength()).toBe(1);
  });

  it('enqueues multiple mutations for different endpoints', () => {
    enqueue('/api/trips/1/lists/2/list-items/3', 'PUT', '{"isPacked":true}');
    enqueue('/api/trips/1/lists/2/list-items/4', 'PUT', '{"isPacked":false}');
    expect(getQueueLength()).toBe(2);
  });

  it('deduplicates: toggling the same item twice cancels out', () => {
    const endpoint = '/api/trips/1/lists/2/list-items/3';
    enqueue(endpoint, 'PUT', '{"isPacked":true}');
    expect(getQueueLength()).toBe(1);

    enqueue(endpoint, 'PUT', '{"isPacked":false}');
    expect(getQueueLength()).toBe(0);
  });

  it('persists queue to localStorage', () => {
    enqueue('/api/trips/1/lists/2/list-items/3', 'PUT', '{"isPacked":true}');

    const raw = store.get('packlight-offline-queue');
    expect(raw).toBeDefined();

    const parsed = JSON.parse(raw!);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].endpoint).toBe('/api/trips/1/lists/2/list-items/3');
    expect(parsed[0].method).toBe('PUT');
    expect(parsed[0].timestamp).toBeGreaterThan(0);
    expect(parsed[0].id).toBeDefined();
  });

  it('queue survives re-read from localStorage', () => {
    enqueue('/api/trips/1/lists/2/list-items/3', 'PUT', '{"isPacked":true}');
    enqueue('/api/trips/1/lists/2/list-items/4', 'PUT', '{"isPacked":true}');

    // Re-reading should get the same count
    expect(getQueueLength()).toBe(2);
  });
});
