import { useMemo } from 'react';
import type { WeightUnit, ListItem } from 'shared';
import { convertWeight, formatWeight } from 'shared';

/** Format a single list item's display weight (weight × quantity), converted to displayUnit */
export function getItemDisplayWeight(
  itemWeight: number | null,
  itemWeightUnit: WeightUnit | null,
  quantity: number,
  displayUnit: WeightUnit,
): { value: number | null; formatted: string } {
  if (itemWeight == null || !itemWeightUnit) {
    return { value: null, formatted: '—' };
  }
  const converted = convertWeight(itemWeight, itemWeightUnit, displayUnit);
  const total = converted * quantity;
  return { value: total, formatted: formatWeight(total, displayUnit) };
}

/** Compute section subtotal weight from list items in that section */
export function computeSectionWeight(
  sectionItems: ListItem[],
  displayUnit: WeightUnit,
): { value: number | null; formatted: string } {
  let total = 0;
  let hasAnyWeight = false;

  for (const li of sectionItems) {
    if (li.item.weight != null && li.item.weightUnit) {
      hasAnyWeight = true;
      const converted = convertWeight(
        li.item.weight,
        li.item.weightUnit,
        displayUnit,
      );
      total += converted * li.quantity;
    }
  }

  if (!hasAnyWeight) return { value: null, formatted: '—' };
  return { value: total, formatted: formatWeight(total, displayUnit) };
}

/** Compute total list weight from all list items */
export function computeListWeight(
  allItems: ListItem[],
  displayUnit: WeightUnit,
): { value: number | null; formatted: string } {
  return computeSectionWeight(allItems, displayUnit);
}

/** Hook: memoized weight display for a single list item */
export function useItemWeight(
  itemWeight: number | null,
  itemWeightUnit: WeightUnit | null,
  quantity: number,
  displayUnit: WeightUnit,
) {
  return useMemo(
    () => getItemDisplayWeight(itemWeight, itemWeightUnit, quantity, displayUnit),
    [itemWeight, itemWeightUnit, quantity, displayUnit],
  );
}

/** Hook: memoized section subtotal */
export function useSectionWeight(sectionItems: ListItem[], displayUnit: WeightUnit) {
  return useMemo(
    () => computeSectionWeight(sectionItems, displayUnit),
    [sectionItems, displayUnit],
  );
}

/** Hook: memoized list total */
export function useListWeight(allItems: ListItem[], displayUnit: WeightUnit) {
  return useMemo(
    () => computeListWeight(allItems, displayUnit),
    [allItems, displayUnit],
  );
}
