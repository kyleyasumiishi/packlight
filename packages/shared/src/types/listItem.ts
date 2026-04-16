import type { Item } from './item.js';

export interface ListItem {
  id: number;
  listId: number;
  itemId: number;
  sectionId: number | null;        // null = Uncategorized
  isPacked: boolean;
  sortOrder: number;
  quantity: number;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
  item: Item;                      // Always joined on fetch
}

export interface AddToListInput {
  itemId: number;
  sectionId?: number | null;
}

export interface UpdateListItemInput {
  isPacked?: boolean;
  sectionId?: number | null;
  sortOrder?: number;
  quantity?: number;
  notes?: string | null;
}

export interface ReorderListItemsInput {
  updates: { id: number; sectionId: number | null; sortOrder: number }[];
}
