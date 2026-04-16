import type { WeightUnit } from '../types/item.js';
export type { WeightUnit } from '../types/item.js';

const GRAMS_PER_LB = 453.592;

export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return value;
  if (from === 'g' && to === 'lb') return value / GRAMS_PER_LB;
  // lb → g
  return value * GRAMS_PER_LB;
}

export function formatWeight(value: number, unit: WeightUnit): string {
  if (unit === 'g') {
    return `${Math.round(value)} g`;
  }
  // lb: show 1 decimal for values < 10, 0 decimals for >= 10
  if (value < 10) {
    return `${value.toFixed(1)} lb`;
  }
  return `${Math.round(value)} lb`;
}
