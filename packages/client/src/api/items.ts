import type { Item, CreateItemInput, UpdateItemInput } from 'shared';
import { client } from '../utils/client.js';

export async function getItems(params?: {
  search?: string;
  category?: string;
  sortBy?: string;
}): Promise<Item[]> {
  const searchParams = new URLSearchParams();
  if (params?.search) searchParams.set('search', params.search);
  if (params?.category) searchParams.set('category', params.category);
  if (params?.sortBy) searchParams.set('sortBy', params.sortBy);

  const query = searchParams.toString();
  const url = query ? `/api/items?${query}` : '/api/items';
  const res = await client<{ data: Item[] }>(url);
  return res.data;
}

export async function createItem(input: CreateItemInput): Promise<Item> {
  const res = await client<{ data: Item }>('/api/items', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export interface ItemDetail extends Item {
  tripHistory: { tripId: number; tripName: string }[];
}

export async function getItem(itemId: string): Promise<ItemDetail> {
  const res = await client<{ data: ItemDetail }>(`/api/items/${itemId}`);
  return res.data;
}

export async function updateItem(itemId: string, input: UpdateItemInput): Promise<Item> {
  const res = await client<{ data: Item }>(`/api/items/${itemId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteItem(itemId: string): Promise<void> {
  await client(`/api/items/${itemId}`, { method: 'DELETE' });
}

export async function searchItems(
  query: string,
): Promise<Pick<Item, 'id' | 'name' | 'category' | 'weight' | 'weightUnit'>[]> {
  const res = await client<{
    data: Pick<Item, 'id' | 'name' | 'category' | 'weight' | 'weightUnit'>[];
  }>(`/api/items/search?q=${encodeURIComponent(query)}`);
  return res.data;
}

export async function getCategories(): Promise<string[]> {
  const res = await client<{ data: string[] }>('/api/items/categories');
  return res.data;
}
