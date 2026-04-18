import type { Trip, CreateTripInput, UpdateTripInput } from 'shared';
import { client } from '../utils/client.js';

export async function getTrips(): Promise<Trip[]> {
  const res = await client<{ data: Trip[] }>('/api/trips');
  return res.data;
}

export async function getTrip(tripId: string): Promise<Trip> {
  const res = await client<{ data: Trip }>(`/api/trips/${tripId}`);
  return res.data;
}

export async function createTrip(input: CreateTripInput): Promise<Trip> {
  const res = await client<{ data: Trip }>('/api/trips', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateTrip(tripId: string, input: UpdateTripInput): Promise<Trip> {
  const res = await client<{ data: Trip }>(`/api/trips/${tripId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteTrip(tripId: string): Promise<void> {
  await client(`/api/trips/${tripId}`, { method: 'DELETE' });
}

export async function copyTrip(tripId: string): Promise<Trip> {
  const res = await client<{ data: Trip }>(`/api/trips/${tripId}/copy`, {
    method: 'POST',
  });
  return res.data;
}

export async function toggleFavorite(tripId: string): Promise<Trip> {
  const res = await client<{ data: Trip }>(`/api/trips/${tripId}/favorite`, {
    method: 'PUT',
  });
  return res.data;
}

export async function generateShareToken(tripId: string): Promise<string> {
  const res = await client<{ data: { shareToken: string } }>(`/api/trips/${tripId}/share`, {
    method: 'POST',
  });
  return res.data.shareToken;
}

export async function revokeShareToken(tripId: string): Promise<void> {
  await client(`/api/trips/${tripId}/share`, { method: 'DELETE' });
}

export async function getSharedTrip(shareToken: string) {
  const res = await client<{ data: unknown }>(`/api/share/${shareToken}`);
  return res.data;
}
