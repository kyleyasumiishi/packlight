import type { PackingList, CreateListInput, UpdateListInput } from 'shared';
import { client } from '../utils/client.js';

export async function getLists(tripId: string): Promise<PackingList[]> {
  const res = await client<{ data: PackingList[] }>(`/api/trips/${tripId}/lists`);
  return res.data;
}

export async function getList(tripId: string, listId: string): Promise<PackingList> {
  const res = await client<{ data: PackingList }>(`/api/trips/${tripId}/lists/${listId}`);
  return res.data;
}

export async function createList(tripId: string, input: CreateListInput): Promise<PackingList> {
  const res = await client<{ data: PackingList }>(`/api/trips/${tripId}/lists`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateList(tripId: string, listId: string, input: UpdateListInput): Promise<PackingList> {
  const res = await client<{ data: PackingList }>(`/api/trips/${tripId}/lists/${listId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteList(tripId: string, listId: string): Promise<void> {
  await client(`/api/trips/${tripId}/lists/${listId}`, { method: 'DELETE' });
}

export async function reorderLists(tripId: string, orderedIds: number[]): Promise<void> {
  await client(`/api/trips/${tripId}/lists/reorder`, {
    method: 'PUT',
    body: JSON.stringify({ orderedIds }),
  });
}
