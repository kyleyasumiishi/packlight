import { eq, and, asc, sql } from 'drizzle-orm';
import type { PackingList, CreateListInput, UpdateListInput } from 'shared';
import { convertWeight } from 'shared';
import { db } from '../db/index.js';
import { packingLists, tripMembers, listSections, listItems, items } from '../db/schema.js';

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function listRow(row: typeof packingLists.$inferSelect): PackingList {
  return {
    id: row.id,
    tripId: row.tripId,
    name: row.name,
    sortOrder: row.sortOrder,
    showSections: row.showSections,
    displayWeightUnit: row.displayWeightUnit as PackingList['displayWeightUnit'],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Verify user owns the trip via trip_members */
async function verifyTripOwnership(userId: number, tripId: number): Promise<boolean> {
  const member = db
    .select()
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, userId)))
    .get();

  return !!member;
}

/** Compute list stats: totalWeight, packedCount, totalCount */
function computeListStats(listId: number, displayWeightUnit: string) {
  const rows = db
    .select({
      listItem: listItems,
      item: items,
    })
    .from(listItems)
    .innerJoin(items, eq(listItems.itemId, items.id))
    .where(eq(listItems.listId, listId))
    .all();

  let totalWeight = 0;
  let packedCount = 0;
  let hasAnyWeight = false;
  const totalCount = rows.length;

  for (const { listItem, item } of rows) {
    if (listItem.isPacked) packedCount++;
    if (item.weight != null && item.weightUnit) {
      hasAnyWeight = true;
      const converted = convertWeight(
        item.weight,
        item.weightUnit as 'g' | 'lb',
        displayWeightUnit as 'g' | 'lb',
      );
      totalWeight += converted * listItem.quantity;
    }
  }

  return {
    totalWeight: hasAnyWeight ? Math.round(totalWeight * 1000) / 1000 : null,
    packedCount,
    totalCount,
  };
}

export async function getLists(userId: number, tripId: number): Promise<PackingList[]> {
  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return [];

  const rows = db
    .select()
    .from(packingLists)
    .where(eq(packingLists.tripId, tripId))
    .orderBy(asc(packingLists.sortOrder))
    .all();

  return rows.map((r) => {
    const stats = computeListStats(r.id, r.displayWeightUnit);
    return { ...listRow(r), ...stats };
  });
}

export async function createList(userId: number, tripId: number, input: CreateListInput): Promise<PackingList | null> {
  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return null;

  const ts = now();

  // Get max sortOrder for this trip's lists
  const maxResult = db
    .select({ maxSort: sql<number>`COALESCE(MAX(${packingLists.sortOrder}), -1)` })
    .from(packingLists)
    .where(eq(packingLists.tripId, tripId))
    .get();

  const sortOrder = (maxResult?.maxSort ?? -1) + 1;

  const row = db
    .insert(packingLists)
    .values({
      tripId,
      name: input.name,
      sortOrder,
      createdAt: ts,
      updatedAt: ts,
    })
    .returning()
    .get();

  return { ...listRow(row), totalWeight: null, packedCount: 0, totalCount: 0 };
}

export async function getList(userId: number, tripId: number, listId: number): Promise<PackingList | null> {
  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return null;

  const row = db
    .select()
    .from(packingLists)
    .where(and(eq(packingLists.id, listId), eq(packingLists.tripId, tripId)))
    .get();

  if (!row) return null;

  const stats = computeListStats(row.id, row.displayWeightUnit);
  return { ...listRow(row), ...stats };
}

export async function updateList(
  userId: number,
  tripId: number,
  listId: number,
  input: UpdateListInput,
): Promise<PackingList | null> {
  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return null;

  const existing = db
    .select()
    .from(packingLists)
    .where(and(eq(packingLists.id, listId), eq(packingLists.tripId, tripId)))
    .get();

  if (!existing) return null;

  const updateData: Record<string, unknown> = { updatedAt: now() };

  if (input.name !== undefined) updateData.name = input.name;
  if (input.showSections !== undefined) updateData.showSections = input.showSections;
  if (input.displayWeightUnit !== undefined) updateData.displayWeightUnit = input.displayWeightUnit;

  const updated = db
    .update(packingLists)
    .set(updateData)
    .where(eq(packingLists.id, listId))
    .returning()
    .get();

  const stats = computeListStats(updated.id, updated.displayWeightUnit);
  return { ...listRow(updated), ...stats };
}

export async function deleteList(userId: number, tripId: number, listId: number): Promise<boolean> {
  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return false;

  const existing = db
    .select()
    .from(packingLists)
    .where(and(eq(packingLists.id, listId), eq(packingLists.tripId, tripId)))
    .get();

  if (!existing) return false;

  db.delete(packingLists).where(eq(packingLists.id, listId)).run();
  return true;
}

export async function reorderLists(userId: number, tripId: number, orderedIds: number[]): Promise<boolean> {
  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return false;

  // Verify all IDs belong to this trip AND all trip lists are included
  const existingLists = db
    .select({ id: packingLists.id })
    .from(packingLists)
    .where(eq(packingLists.tripId, tripId))
    .all();

  const existingIds = new Set(existingLists.map((l) => l.id));
  const orderedSet = new Set(orderedIds);

  // Reject if payload contains IDs not in this trip
  for (const id of orderedIds) {
    if (!existingIds.has(id)) return false;
  }

  // Reject if payload is missing any lists from this trip
  if (orderedSet.size !== existingIds.size) return false;

  // Reject duplicate IDs in payload
  if (orderedIds.length !== orderedSet.size) return false;

  const ts = now();

  db.transaction((tx) => {
    for (let i = 0; i < orderedIds.length; i++) {
      tx.update(packingLists)
        .set({ sortOrder: i, updatedAt: ts })
        .where(eq(packingLists.id, orderedIds[i]))
        .run();
    }
  });

  return true;
}
