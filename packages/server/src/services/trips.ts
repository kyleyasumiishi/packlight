import crypto from 'crypto';
import { eq, and, desc } from 'drizzle-orm';
import type { CreateTripInput, UpdateTripInput, Trip, WeatherSummary } from 'shared';
import { db } from '../db/index.js';
import {
  trips,
  tripMembers,
  packingLists,
  listSections,
  listItems,
  items as itemsTable,
} from '../db/schema.js';
import { fetchWeather, geocodeDestination, isWeatherCacheValid } from './weather.js';

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function tripRow(row: typeof trips.$inferSelect): Omit<Trip, 'weather'> {
  return {
    id: row.id,
    name: row.name,
    destination: row.destination,
    description: row.description,
    coverImageUrl: row.coverImageUrl,
    startDate: row.startDate,
    endDate: row.endDate,
    notes: row.notes,
    shareToken: row.shareToken,
    isFavorite: row.isFavorite,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Verify user owns the trip via trip_members */
async function verifyOwnership(userId: number, tripId: number): Promise<typeof trips.$inferSelect | null> {
  const member = db
    .select()
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, userId)))
    .get();

  if (!member) return null;

  return db.select().from(trips).where(eq(trips.id, tripId)).get() ?? null;
}

export async function getTrips(userId: number): Promise<Trip[]> {
  const rows = db
    .select({ trip: trips })
    .from(tripMembers)
    .innerJoin(trips, eq(tripMembers.tripId, trips.id))
    .where(eq(tripMembers.userId, userId))
    .orderBy(desc(trips.updatedAt))
    .all();

  return rows.map((r) => ({ ...tripRow(r.trip), weather: undefined }));
}

export async function createTrip(userId: number, input: CreateTripInput): Promise<Trip> {
  const ts = now();

  const trip = db.transaction((tx) => {
    const newTrip = tx
      .insert(trips)
      .values({
        name: input.name,
        destination: input.destination ?? null,
        description: input.description ?? null,
        coverImageUrl: input.coverImageUrl ?? null,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        notes: input.notes ?? null,
        createdByUserId: userId,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning()
      .get();

    tx.insert(tripMembers)
      .values({
        tripId: newTrip.id,
        userId,
        role: 'owner',
        joinedAt: ts,
      })
      .run();

    return newTrip;
  });

  return { ...tripRow(trip), weather: undefined };
}

export async function getTrip(userId: number, tripId: number): Promise<Trip | null> {
  const trip = await verifyOwnership(userId, tripId);
  if (!trip) return null;

  let weather: WeatherSummary | null = null;

  // Weather logic: only if destination + at least one date
  if (trip.destination && (trip.startDate || trip.endDate)) {
    // Check cache
    if (trip.weatherData && isWeatherCacheValid(trip.weatherFetchedAt)) {
      try {
        weather = JSON.parse(trip.weatherData) as WeatherSummary;
      } catch {
        weather = null;
      }
    } else {
      // Fetch fresh weather
      const geo = await geocodeDestination(trip.destination);
      if (geo) {
        weather = await fetchWeather(
          trip.destination,
          geo.lat,
          geo.lng,
          trip.startDate,
          trip.endDate,
        );

        if (weather) {
          // Cache the result
          db.update(trips)
            .set({
              weatherData: JSON.stringify(weather),
              weatherFetchedAt: now(),
            })
            .where(eq(trips.id, tripId))
            .run();
        }
      }
    }
  }

  return { ...tripRow(trip), weather };
}

export async function updateTrip(
  userId: number,
  tripId: number,
  input: UpdateTripInput,
): Promise<Trip | null> {
  const existing = await verifyOwnership(userId, tripId);
  if (!existing) return null;

  const updateData: Record<string, unknown> = { updatedAt: now() };

  if (input.name !== undefined) updateData.name = input.name;
  if (input.destination !== undefined) updateData.destination = input.destination;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.coverImageUrl !== undefined) updateData.coverImageUrl = input.coverImageUrl;
  if (input.startDate !== undefined) updateData.startDate = input.startDate;
  if (input.endDate !== undefined) updateData.endDate = input.endDate;
  if (input.notes !== undefined) updateData.notes = input.notes;

  // Invalidate weather cache if destination or dates changed
  const weatherFieldsChanged =
    (input.destination !== undefined && input.destination !== existing.destination) ||
    (input.startDate !== undefined && input.startDate !== existing.startDate) ||
    (input.endDate !== undefined && input.endDate !== existing.endDate);

  if (weatherFieldsChanged) {
    updateData.weatherData = null;
    updateData.weatherFetchedAt = null;
  }

  const updated = db
    .update(trips)
    .set(updateData)
    .where(eq(trips.id, tripId))
    .returning()
    .get();

  return { ...tripRow(updated), weather: undefined };
}

export async function deleteTrip(userId: number, tripId: number): Promise<boolean> {
  const trip = await verifyOwnership(userId, tripId);
  if (!trip) return false;

  db.delete(trips).where(eq(trips.id, tripId)).run();
  return true;
}

export async function copyTrip(userId: number, tripId: number): Promise<Trip | null> {
  const trip = await verifyOwnership(userId, tripId);
  if (!trip) return null;

  const ts = now();

  const newTrip = db.transaction((tx) => {
    // 1. Create new trip (no weather data — fresh trip fetches its own)
    const created = tx
      .insert(trips)
      .values({
        name: `${trip.name} (copy)`,
        destination: trip.destination,
        description: trip.description,
        coverImageUrl: trip.coverImageUrl,
        startDate: trip.startDate,
        endDate: trip.endDate,
        notes: trip.notes,
        createdByUserId: userId,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning()
      .get();

    // 2. Create trip_members owner row
    tx.insert(tripMembers)
      .values({
        tripId: created.id,
        userId,
        role: 'owner',
        joinedAt: ts,
      })
      .run();

    // 3. Copy packing lists
    const lists = tx
      .select()
      .from(packingLists)
      .where(eq(packingLists.tripId, tripId))
      .all();

    for (const list of lists) {
      const newList = tx
        .insert(packingLists)
        .values({
          tripId: created.id,
          name: list.name,
          sortOrder: list.sortOrder,
          showSections: list.showSections,
          displayWeightUnit: list.displayWeightUnit,
          createdAt: ts,
          updatedAt: ts,
        })
        .returning()
        .get();

      // 4. Copy sections for this list
      const sections = tx
        .select()
        .from(listSections)
        .where(eq(listSections.listId, list.id))
        .all();

      const sectionIdMap = new Map<number, number>();

      for (const section of sections) {
        const newSection = tx
          .insert(listSections)
          .values({
            listId: newList.id,
            name: section.name,
            sortOrder: section.sortOrder,
            createdAt: ts,
            updatedAt: ts,
          })
          .returning()
          .get();

        sectionIdMap.set(section.id, newSection.id);
      }

      // 5. Copy list items (same itemId references — NOT duplicated)
      const items = tx
        .select()
        .from(listItems)
        .where(eq(listItems.listId, list.id))
        .all();

      for (const item of items) {
        tx.insert(listItems)
          .values({
            listId: newList.id,
            itemId: item.itemId,
            sectionId: item.sectionId ? sectionIdMap.get(item.sectionId) ?? null : null,
            isPacked: false, // Reset packed status on copy
            sortOrder: item.sortOrder,
            quantity: item.quantity,
            notes: item.notes,
            createdAt: ts,
            updatedAt: ts,
          })
          .run();
      }
    }

    return created;
  });

  return { ...tripRow(newTrip), weather: undefined };
}

export async function generateShareToken(userId: number, tripId: number): Promise<string | null> {
  const trip = await verifyOwnership(userId, tripId);
  if (!trip) return null;

  const token = crypto.randomUUID();

  db.update(trips)
    .set({ shareToken: token, updatedAt: now() })
    .where(eq(trips.id, tripId))
    .run();

  return token;
}

export async function revokeShareToken(userId: number, tripId: number): Promise<boolean> {
  const trip = await verifyOwnership(userId, tripId);
  if (!trip) return false;

  db.update(trips)
    .set({ shareToken: null, updatedAt: now() })
    .where(eq(trips.id, tripId))
    .run();

  return true;
}

export async function toggleFavorite(userId: number, tripId: number): Promise<Trip | null> {
  const trip = await verifyOwnership(userId, tripId);
  if (!trip) return null;

  const updated = db
    .update(trips)
    .set({ isFavorite: !trip.isFavorite, updatedAt: now() })
    .where(eq(trips.id, tripId))
    .returning()
    .get();

  return { ...tripRow(updated), weather: undefined };
}

/** Get a trip by share token — public, no auth. Returns stripped-down data. */
export async function getSharedTrip(shareToken: string) {
  const trip = db
    .select()
    .from(trips)
    .where(eq(trips.shareToken, shareToken))
    .get();

  if (!trip) return null;

  // Fetch weather if applicable
  let weather: WeatherSummary | null = null;
  if (trip.destination && (trip.startDate || trip.endDate)) {
    if (trip.weatherData && isWeatherCacheValid(trip.weatherFetchedAt)) {
      try {
        weather = JSON.parse(trip.weatherData) as WeatherSummary;
      } catch {
        weather = null;
      }
    }
    // Don't fetch fresh weather for shared views — only use cache
  }

  // Get all lists with sections and items (stripped — no notes, no internal IDs exposed unnecessarily)
  const lists = db
    .select()
    .from(packingLists)
    .where(eq(packingLists.tripId, trip.id))
    .orderBy(packingLists.sortOrder)
    .all();

  const listsWithItems = lists.map((list) => {
    const sections = db
      .select()
      .from(listSections)
      .where(eq(listSections.listId, list.id))
      .orderBy(listSections.sortOrder)
      .all();

    const itemRows = db
      .select({
        listItem: listItems,
        item: itemsTable,
      })
      .from(listItems)
      .innerJoin(itemsTable, eq(listItems.itemId, itemsTable.id))
      .where(eq(listItems.listId, list.id))
      .orderBy(listItems.sortOrder)
      .all();

    return {
      name: list.name,
      sortOrder: list.sortOrder,
      showSections: list.showSections,
      displayWeightUnit: list.displayWeightUnit,
      sections: sections.map((s) => ({
        name: s.name,
        sortOrder: s.sortOrder,
      })),
      items: itemRows.map(({ listItem: li, item }) => ({
        name: item.name,
        category: item.category ?? null,
        weight: item.weight ?? null,
        weightUnit: item.weightUnit ?? null,
        quantity: li.quantity,
        isPacked: li.isPacked,
        sectionName: li.sectionId
          ? sections.find((s) => s.id === li.sectionId)?.name ?? 'Uncategorized'
          : 'Uncategorized',
      })),
    };
  });

  return {
    name: trip.name,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    coverImageUrl: trip.coverImageUrl,
    weather,
    lists: listsWithItems,
  };
}
