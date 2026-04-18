import { useState, useCallback } from 'react';

const STORAGE_KEY = 'packlight_compact_view';

export function useCompactView() {
  const [compactView, setCompactViewState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const setCompactView = useCallback((value: boolean) => {
    setCompactViewState(value);
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // localStorage unavailable
    }
  }, []);

  return { compactView, setCompactView };
}
