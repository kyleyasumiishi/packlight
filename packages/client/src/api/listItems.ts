import type { ListItem, AddToListInput, UpdateListItemInput, ReorderListItemsInput } from 'shared';
import { client } from '../utils/client.js';

export async function getListItems(tripId: string, listId: string): Promise<ListItem[]> {
  const res = await client<{ data: ListItem[] }>(
    `/api/trips/${tripId}/lists/${listId}/list-items`,
  );
  return res.data;
}

export async function addToList(
  tripId: string,
  listId: string,
  input: AddToListInput,
): Promise<ListItem> {
  const res = await client<{ data: ListItem }>(
    `/api/trips/${tripId}/lists/${listId}/list-items`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  return res.data;
}

export async function updateListItem(
  tripId: string,
  listId: string,
  listItemId: number,
  input: UpdateListItemInput,
): Promise<ListItem> {
  const res = await client<{ data: ListItem }>(
    `/api/trips/${tripId}/lists/${listId}/list-items/${listItemId}`,
    {
      method: 'PUT',
      body: JSON.stringify(input),
    },
  );
  return res.data;
}

export async function removeFromList(
  tripId: string,
  listId: string,
  listItemId: number,
): Promise<void> {
  await client(
    `/api/trips/${tripId}/lists/${listId}/list-items/${listItemId}`,
    { method: 'DELETE' },
  );
}

export async function reorderListItems(
  tripId: string,
  listId: string,
  input: ReorderListItemsInput,
): Promise<void> {
  await client(
    `/api/trips/${tripId}/lists/${listId}/list-items/reorder`,
    {
      method: 'PUT',
      body: JSON.stringify(input),
    },
  );
}
