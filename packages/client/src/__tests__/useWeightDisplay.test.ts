import { describe, it, expect } from 'vitest';
import type { ListItem } from 'shared';
import {
  getItemDisplayWeight,
  computeSectionWeight,
  computeListWeight,
} from '../hooks/useWeightDisplay.js';

function makeListItem(
  overrides: Partial<Omit<ListItem, 'item'>> & { item?: Partial<ListItem['item']> } = {},
): ListItem {
  const { item: itemOverrides, ...rest } = overrides;
  return {
    id: 1,
    listId: 1,
    itemId: 1,
    sectionId: null,
    isPacked: false,
    sortOrder: 0,
    quantity: 1,
    notes: null,
    createdAt: 0,
    updatedAt: 0,
    ...rest,
    item: {
      id: 1,
      userId: 1,
      name: 'Test',
      description: null,
      weight: null,
      weightUnit: null,
      photoUrl: null,
      notes: null,
      category: null,
      createdAt: 0,
      updatedAt: 0,
      ...itemOverrides,
    },
  };
}

describe('getItemDisplayWeight', () => {
  it('converts g to lb correctly for display', () => {
    const result = getItemDisplayWeight(453.592, 'g', 1, 'lb');
    expect(result.value).toBeCloseTo(1, 2);
    expect(result.formatted).toContain('lb');
  });

  it('converts lb to g correctly for display', () => {
    const result = getItemDisplayWeight(1, 'lb', 1, 'g');
    expect(result.value).toBeCloseTo(453.592, 1);
    expect(result.formatted).toContain('g');
  });

  it('returns — for items with no weight', () => {
    const result = getItemDisplayWeight(null, null, 1, 'g');
    expect(result.value).toBe(null);
    expect(result.formatted).toBe('—');
  });

  it('multiplies weight by quantity (100g × 3 = 300g)', () => {
    const result = getItemDisplayWeight(100, 'g', 3, 'g');
    expect(result.value).toBe(300);
    expect(result.formatted).toBe('300 g');
  });

  it('null weight + quantity > 1 returns — (not 0 g or NaN)', () => {
    const result = getItemDisplayWeight(null, null, 5, 'g');
    expect(result.value).toBe(null);
    expect(result.formatted).toBe('—');
  });

  it('formats output string correctly', () => {
    expect(getItemDisplayWeight(340, 'g', 1, 'g').formatted).toBe('340 g');
    const lbResult = getItemDisplayWeight(1.2, 'lb', 1, 'lb');
    expect(lbResult.formatted).toBe('1.2 lb');
  });
});

describe('computeSectionWeight', () => {
  it('sums weight × quantity for all items in section', () => {
    const items = [
      makeListItem({ quantity: 2, item: { weight: 100, weightUnit: 'g' } }),
      makeListItem({ id: 2, quantity: 1, item: { weight: 50, weightUnit: 'g' } }),
    ];
    const result = computeSectionWeight(items, 'g');
    expect(result.value).toBe(250); // 100*2 + 50*1
  });

  it('returns — when no items have weight', () => {
    const items = [
      makeListItem({ quantity: 1 }),
      makeListItem({ id: 2, quantity: 3 }),
    ];
    const result = computeSectionWeight(items, 'g');
    expect(result.value).toBe(null);
    expect(result.formatted).toBe('—');
  });

  it('skips null weight items in total', () => {
    const items = [
      makeListItem({ quantity: 1, item: { weight: 200, weightUnit: 'g' } }),
      makeListItem({ id: 2, quantity: 2 }), // no weight
    ];
    const result = computeSectionWeight(items, 'g');
    expect(result.value).toBe(200);
  });
});

describe('computeListWeight', () => {
  it('sums weight × quantity for all items in list', () => {
    const items = [
      makeListItem({ quantity: 1, item: { weight: 100, weightUnit: 'g' } }),
      makeListItem({ id: 2, quantity: 3, item: { weight: 50, weightUnit: 'g' } }),
    ];
    const result = computeListWeight(items, 'g');
    expect(result.value).toBe(250); // 100*1 + 50*3
  });
});
