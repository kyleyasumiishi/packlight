import { eq, and, asc, sql } from 'drizzle-orm';
import type { ListSection, CreateSectionInput, UpdateSectionInput } from 'shared';
import { db } from '../db/index.js';
import { listSections, packingLists, tripMembers } from '../db/schema.js';

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function sectionRow(row: typeof listSections.$inferSelect): ListSection {
  return {
    id: row.id,
    listId: row.listId,
    name: row.name,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Verify user owns the trip that contains this list */
async function verifyListOwnership(userId: number, tripId: number, listId: number): Promise<boolean> {
  const member = db
    .select()
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, userId)))
    .get();

  if (!member) return false;

  const list = db
    .select()
    .from(packingLists)
    .where(and(eq(packingLists.id, listId), eq(packingLists.tripId, tripId)))
    .get();

  return !!list;
}

export async function getSections(userId: number, tripId: number, listId: number): Promise<ListSection[]> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return [];

  const rows = db
    .select()
    .from(listSections)
    .where(eq(listSections.listId, listId))
    .orderBy(asc(listSections.sortOrder))
    .all();

  return rows.map(sectionRow);
}

export async function createSection(
  userId: number,
  tripId: number,
  listId: number,
  input: CreateSectionInput,
): Promise<ListSection | null> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return null;

  const ts = now();

  // Get max sortOrder for this list's sections
  const maxResult = db
    .select({ maxSort: sql<number>`COALESCE(MAX(${listSections.sortOrder}), -1)` })
    .from(listSections)
    .where(eq(listSections.listId, listId))
    .get();

  const sortOrder = (maxResult?.maxSort ?? -1) + 1;

  const row = db
    .insert(listSections)
    .values({
      listId,
      name: input.name,
      sortOrder,
      createdAt: ts,
      updatedAt: ts,
    })
    .returning()
    .get();

  return sectionRow(row);
}

export async function updateSection(
  userId: number,
  tripId: number,
  listId: number,
  sectionId: number,
  input: UpdateSectionInput,
): Promise<ListSection | null> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return null;

  const existing = db
    .select()
    .from(listSections)
    .where(and(eq(listSections.id, sectionId), eq(listSections.listId, listId)))
    .get();

  if (!existing) return null;

  const updated = db
    .update(listSections)
    .set({ name: input.name, updatedAt: now() })
    .where(eq(listSections.id, sectionId))
    .returning()
    .get();

  return sectionRow(updated);
}

export async function deleteSection(
  userId: number,
  tripId: number,
  listId: number,
  sectionId: number,
): Promise<boolean> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return false;

  const existing = db
    .select()
    .from(listSections)
    .where(and(eq(listSections.id, sectionId), eq(listSections.listId, listId)))
    .get();

  if (!existing) return false;

  // ON DELETE SET NULL on list_items.sectionId handles reassigning items to Uncategorized
  db.delete(listSections).where(eq(listSections.id, sectionId)).run();
  return true;
}

export async function reorderSections(
  userId: number,
  tripId: number,
  listId: number,
  orderedIds: number[],
): Promise<boolean> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return false;

  // Verify all IDs belong to this list AND all list sections are included
  const existingSections = db
    .select({ id: listSections.id })
    .from(listSections)
    .where(eq(listSections.listId, listId))
    .all();

  const existingIds = new Set(existingSections.map((s) => s.id));
  const orderedSet = new Set(orderedIds);

  // Reject if payload contains IDs not in this list
  for (const id of orderedIds) {
    if (!existingIds.has(id)) return false;
  }

  // Reject if payload is missing any sections from this list
  if (orderedSet.size !== existingIds.size) return false;

  // Reject duplicate IDs in payload
  if (orderedIds.length !== orderedSet.size) return false;

  const ts = now();

  db.transaction((tx) => {
    for (let i = 0; i < orderedIds.length; i++) {
      tx.update(listSections)
        .set({ sortOrder: i, updatedAt: ts })
        .where(eq(listSections.id, orderedIds[i]))
        .run();
    }
  });

  return true;
}
