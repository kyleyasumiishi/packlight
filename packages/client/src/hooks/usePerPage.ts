import { useState, useCallback } from 'react';

export type PerPageOption = 25 | 50 | 100 | 'max';

const STORAGE_KEY_ITEMS = 'packlight_items_per_page';
const STORAGE_KEY_TRIPS = 'packlight_trips_per_page';
const DEFAULT_PER_PAGE: PerPageOption = 50;

function readStored(key: string): PerPageOption {
  try {
    const val = localStorage.getItem(key);
    if (val === 'max') return 'max';
    const num = Number(val);
    if (num === 25 || num === 50 || num === 100) return num;
  } catch {
    // localStorage unavailable
  }
  return DEFAULT_PER_PAGE;
}

function writeStored(key: string, value: PerPageOption) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // localStorage unavailable
  }
}

export function useItemsPerPage() {
  return usePerPage(STORAGE_KEY_ITEMS);
}

export function useTripsPerPage() {
  return usePerPage(STORAGE_KEY_TRIPS);
}

function usePerPage(storageKey: string) {
  const [perPage, setPerPageState] = useState<PerPageOption>(() => readStored(storageKey));

  const setPerPage = useCallback(
    (value: PerPageOption) => {
      setPerPageState(value);
      writeStored(storageKey, value);
    },
    [storageKey],
  );

  return { perPage, setPerPage };
}

/** Paginate an array client-side. Clamps page to valid range. */
export function paginate<T>(items: T[], page: number, perPage: PerPageOption): {
  pageItems: T[];
  totalPages: number;
  total: number;
  clampedPage: number;
} {
  const total = items.length;
  if (perPage === 'max') {
    return { pageItems: items, totalPages: 1, total, clampedPage: 1 };
  }
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const clampedPage = Math.max(1, Math.min(page, totalPages));
  const start = (clampedPage - 1) * perPage;
  const pageItems = items.slice(start, start + perPage);
  return { pageItems, totalPages, total, clampedPage };
}
