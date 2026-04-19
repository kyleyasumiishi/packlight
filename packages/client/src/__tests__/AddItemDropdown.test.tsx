// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
afterEach(cleanup);
import userEvent from '@testing-library/user-event';
import { AddItemDropdown } from '../components/listItems/AddItemDropdown.js';

// Mock the API modules
vi.mock('../api/items.js', () => ({
  searchItems: vi.fn(),
  createItem: vi.fn(),
}));

import { searchItems, createItem } from '../api/items.js';

const mockSearchItems = vi.mocked(searchItems);
const mockCreateItem = vi.mocked(createItem);

beforeEach(() => {
  vi.clearAllMocks();
  mockSearchItems.mockResolvedValue([]);
});

describe('AddItemDropdown', () => {
  it('renders search input when opened', () => {
    render(
      <AddItemDropdown
        sectionId={null}
        onAddItem={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByPlaceholderText('Search items...')).toBeInTheDocument();
  });

  it('shows results matching query', async () => {
    const user = userEvent.setup();
    mockSearchItems.mockResolvedValue([
      { id: 1, name: 'Jacket', category: 'Clothing', weight: 340, weightUnit: 'g' },
      { id: 2, name: 'Jeans', category: 'Clothing', weight: 500, weightUnit: 'g' },
    ]);

    render(
      <AddItemDropdown
        sectionId={null}
        onAddItem={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    await user.type(screen.getByPlaceholderText('Search items...'), 'jac');

    await waitFor(() => {
      expect(screen.getByText('Jacket')).toBeInTheDocument();
      expect(screen.getByText('Jeans')).toBeInTheDocument();
    });
  });

  it('shows "Create \'xyz\'" when no exact match', async () => {
    const user = userEvent.setup();
    mockSearchItems.mockResolvedValue([
      { id: 1, name: 'Jacket', category: null, weight: null, weightUnit: null },
    ]);

    render(
      <AddItemDropdown
        sectionId={null}
        onAddItem={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    await user.type(screen.getByPlaceholderText('Search items...'), 'jac');

    await waitFor(() => {
      expect(screen.getByText(/Create/)).toBeInTheDocument();
    });
  });

  it('clicking result calls addToList with correct sectionId', async () => {
    const user = userEvent.setup();
    const onAddItem = vi.fn().mockResolvedValue(undefined);
    mockSearchItems.mockResolvedValue([
      { id: 42, name: 'Jacket', category: null, weight: null, weightUnit: null },
    ]);

    render(
      <AddItemDropdown
        sectionId={7}
        onAddItem={onAddItem}
        onClose={vi.fn()}
      />,
    );

    await user.type(screen.getByPlaceholderText('Search items...'), 'Jacket');

    await waitFor(() => {
      expect(screen.getByText('Jacket')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Jacket'));

    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledWith(42, 7);
    });
  });

  it('creating new item calls createItem then addToList', async () => {
    const user = userEvent.setup();
    const onAddItem = vi.fn().mockResolvedValue(undefined);
    mockSearchItems.mockResolvedValue([]);
    mockCreateItem.mockResolvedValue({
      id: 99,
      userId: 1,
      name: 'New Item',
      description: null,
      weight: null,
      weightUnit: null,
      photoUrl: null,
      notes: null,
      category: null,
      createdAt: 0,
      updatedAt: 0,
    });

    render(
      <AddItemDropdown
        sectionId={null}
        onAddItem={onAddItem}
        onClose={vi.fn()}
      />,
    );

    await user.type(screen.getByPlaceholderText('Search items...'), 'New Item');

    await waitFor(() => {
      expect(screen.getByText(/Create/)).toBeInTheDocument();
    });

    await user.click(screen.getByText(/Create/));

    await waitFor(() => {
      expect(mockCreateItem).toHaveBeenCalledWith({ name: 'New Item' });
      expect(onAddItem).toHaveBeenCalledWith(99, null);
    });
  });

  it('Esc key closes dropdown', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <AddItemDropdown
        sectionId={null}
        onAddItem={vi.fn()}
        onClose={onClose}
      />,
    );

    await user.type(screen.getByPlaceholderText('Search items...'), 'test');
    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalled();
  });

  it('arrow keys navigate results', async () => {
    const user = userEvent.setup();
    mockSearchItems.mockResolvedValue([
      { id: 1, name: 'Alpha', category: null, weight: null, weightUnit: null },
      { id: 2, name: 'Beta', category: null, weight: null, weightUnit: null },
    ]);

    render(
      <AddItemDropdown
        sectionId={null}
        onAddItem={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    await user.type(screen.getByPlaceholderText('Search items...'), 'a');

    await waitFor(() => {
      expect(screen.getByText('Alpha')).toBeInTheDocument();
    });

    // Arrow down to select first item
    await user.keyboard('{ArrowDown}');
    // The first item should be highlighted (bg-emerald-50)
    const alphaBtn = screen.getByText('Alpha').closest('button');
    expect(alphaBtn?.className).toContain('bg-emerald-50');

    // Arrow down to select second item
    await user.keyboard('{ArrowDown}');
    const betaBtn = screen.getByText('Beta').closest('button');
    expect(betaBtn?.className).toContain('bg-emerald-50');
  });
});
