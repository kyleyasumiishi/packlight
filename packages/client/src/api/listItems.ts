import type { ListItem, AddToListInput, UpdateListItemInput, ReorderListItemsInput } from 'shared';
import { client, isNetworkError } from '../utils/client.js';
import { enqueue } from '../utils/offlineQueue.js';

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
  const endpoint = `/api/trips/${tripId}/lists/${listId}/list-items/${listItemId}`;
  const body = JSON.stringify(input);

  try {
    const res = await client<{ data: ListItem }>(endpoint, {
      method: 'PUT',
      body,
    });
    return res.data;
  } catch (err) {
    // Queue packed toggles for offline sync — the UI already updated optimistically
    if (isNetworkError(err) && input.isPacked !== undefined) {
      enqueue(endpoint, 'PUT', body);
      // Return a stub so the optimistic UI stays in place
      return { id: listItemId } as ListItem;
    }
    throw err;
  }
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
