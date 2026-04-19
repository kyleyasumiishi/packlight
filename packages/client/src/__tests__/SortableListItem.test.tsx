// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { ListItem } from 'shared';
import { SortableListItem } from '../components/listItems/SortableListItem.js';

function makeListItem(overrides: Partial<Omit<ListItem, 'item'>> = {}): ListItem {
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
    ...overrides,
    item: {
      id: 1,
      userId: 1,
      name: 'Test Item',
      description: null,
      weight: 100,
      weightUnit: 'g',
      photoUrl: null,
      notes: null,
      category: 'Gear',
      createdAt: 0,
      updatedAt: 0,
    },
  };
}

function renderWithDnd(ui: React.ReactElement) {
  return render(
    <DndContext>
      <SortableContext items={['1']} strategy={verticalListSortingStrategy}>
        {ui}
      </SortableContext>
    </DndContext>,
  );
}

describe('SortableListItem', () => {
  it('renders ListItemRow with drag handle', () => {
    renderWithDnd(
      <SortableListItem
        listItem={makeListItem()}
        displayWeightUnit="g"
        onTogglePacked={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(screen.getByText('Test Item')).toBeInTheDocument();
    expect(screen.getByLabelText('Drag to reorder item')).toBeInTheDocument();
  });

  it('drag handle has correct aria attributes for accessibility', () => {
    renderWithDnd(
      <SortableListItem
        listItem={makeListItem()}
        displayWeightUnit="g"
        onTogglePacked={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    const handle = screen.getByLabelText('Drag to reorder item');
    expect(handle.tagName).toBe('BUTTON');
    expect(handle).not.toHaveAttribute('tabindex', '-1');
  });

  it('disables drag handle when dragDisabled is true', () => {
    renderWithDnd(
      <SortableListItem
        listItem={makeListItem()}
        displayWeightUnit="g"
        onTogglePacked={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onRemove={vi.fn()}
        dragDisabled
      />,
    );

    const handle = screen.getByLabelText('Drag to reorder item');
    expect(handle).toHaveAttribute('tabindex', '-1');
  });
});
