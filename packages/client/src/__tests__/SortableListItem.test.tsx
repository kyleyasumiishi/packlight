// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DndContext } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { ListItem } from 'shared';
import { SortableListItem } from '../components/listItems/SortableListItem.js';

afterEach(cleanup);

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
    <MemoryRouter>
      <DndContext>
        <SortableContext items={['1']} strategy={verticalListSortingStrategy}>
          {ui}
        </SortableContext>
      </DndContext>
    </MemoryRouter>,
  );
}

describe('SortableListItem', () => {
  it('renders item name and weight', () => {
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
    expect(screen.getByText('100 g')).toBeInTheDocument();
  });

  it('renders checkbox for packed state', () => {
    renderWithDnd(
      <SortableListItem
        listItem={makeListItem()}
        displayWeightUnit="g"
        onTogglePacked={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    const checkbox = screen.getByLabelText('Mark Test Item as packed');
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).not.toBeChecked();
  });

  it('shows item actions menu button', () => {
    renderWithDnd(
      <SortableListItem
        listItem={makeListItem()}
        displayWeightUnit="g"
        onTogglePacked={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Item actions')).toBeInTheDocument();
  });
});
