import type { ListSection, CreateSectionInput, UpdateSectionInput } from 'shared';
import { client } from '../utils/client.js';

export async function getSections(tripId: string, listId: string): Promise<ListSection[]> {
  const res = await client<{ data: ListSection[] }>(`/api/trips/${tripId}/lists/${listId}/sections`);
  return res.data;
}

export async function createSection(tripId: string, listId: string, input: CreateSectionInput): Promise<ListSection> {
  const res = await client<{ data: ListSection }>(`/api/trips/${tripId}/lists/${listId}/sections`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateSection(
  tripId: string,
  listId: string,
  sectionId: string,
  input: UpdateSectionInput,
): Promise<ListSection> {
  const res = await client<{ data: ListSection }>(`/api/trips/${tripId}/lists/${listId}/sections/${sectionId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteSection(tripId: string, listId: string, sectionId: string): Promise<void> {
  await client(`/api/trips/${tripId}/lists/${listId}/sections/${sectionId}`, { method: 'DELETE' });
}

export async function reorderSections(tripId: string, listId: string, orderedIds: number[]): Promise<void> {
  await client(`/api/trips/${tripId}/lists/${listId}/sections/reorder`, {
    method: 'PUT',
    body: JSON.stringify({ orderedIds }),
  });
}
