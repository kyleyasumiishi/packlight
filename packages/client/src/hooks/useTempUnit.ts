import { useState, useCallback } from 'react';

export type TempUnit = 'F' | 'C';

const STORAGE_KEY = 'packlight_temp_unit';
const DEFAULT_UNIT: TempUnit = 'F';

function readStored(): TempUnit {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'F' || val === 'C') return val;
  } catch {
    // localStorage unavailable
  }
  return DEFAULT_UNIT;
}

export function useTempUnit() {
  const [tempUnit, setTempUnitState] = useState<TempUnit>(() => readStored());

  const setTempUnit = useCallback((value: TempUnit) => {
    setTempUnitState(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // localStorage unavailable
    }
  }, []);

  return { tempUnit, setTempUnit };
}
