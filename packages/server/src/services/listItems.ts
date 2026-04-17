import { eq, and, asc, sql, isNull, inArray } from 'drizzle-orm';
import type { ListItem, AddToListInput, UpdateListItemInput } from 'shared';
import { db } from '../db/index.js';
import { listItems, items, packingLists, listSections, tripMembers } from '../db/schema.js';

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function listItemRow(
  li: typeof listItems.$inferSelect,
  item: typeof items.$inferSelect,
): ListItem {
  return {
    id: li.id,
    listId: li.listId,
    itemId: li.itemId,
    sectionId: li.sectionId,
    isPacked: li.isPacked,
    sortOrder: li.sortOrder,
    quantity: li.quantity,
    notes: li.notes,
    createdAt: li.createdAt,
    updatedAt: li.updatedAt,
    item: {
      id: item.id,
      userId: item.userId,
      name: item.name,
      description: item.description,
      weight: item.weight,
      weightUnit: item.weightUnit as ListItem['item']['weightUnit'],
      photoUrl: item.photoUrl,
      notes: item.notes,
      category: item.category,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    },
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

export async function getListItems(
  userId: number,
  tripId: number,
  listId: number,
): Promise<ListItem[]> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return [];

  const rows = db
    .select({ listItem: listItems, item: items })
    .from(listItems)
    .innerJoin(items, eq(listItems.itemId, items.id))
    .where(eq(listItems.listId, listId))
    .orderBy(asc(listItems.sectionId), asc(listItems.sortOrder))
    .all();

  return rows.map(({ listItem, item }) => listItemRow(listItem, item));
}

export async function addToList(
  userId: number,
  tripId: number,
  listId: number,
  input: AddToListInput,
): Promise<ListItem | null> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return null;

  // Verify item exists and belongs to user
  const item = db
    .select()
    .from(items)
    .where(and(eq(items.id, input.itemId), eq(items.userId, userId)))
    .get();

  if (!item) return null;

  // If sectionId provided, verify it belongs to this list
  if (input.sectionId != null) {
    const section = db
      .select()
      .from(listSections)
      .where(and(eq(listSections.id, input.sectionId), eq(listSections.listId, listId)))
      .get();
    if (!section) return null;
  }

  const sectionId = input.sectionId ?? null;

  // Get max sortOrder within the target section
  const maxResult = db
    .select({ maxSort: sql<number>`COALESCE(MAX(${listItems.sortOrder}), -1)` })
    .from(listItems)
    .where(
      and(
        eq(listItems.listId, listId),
        sectionId === null
          ? isNull(listItems.sectionId)
          : eq(listItems.sectionId, sectionId),
      ),
    )
    .get();

  const sortOrder = (maxResult?.maxSort ?? -1) + 1;
  const ts = now();

  const row = db
    .insert(listItems)
    .values({
      listId,
      itemId: input.itemId,
      sectionId,
      sortOrder,
      createdAt: ts,
      updatedAt: ts,
    })
    .returning()
    .get();

  return listItemRow(row, item);
}

export async function removeFromList(
  userId: number,
  tripId: number,
  listId: number,
  listItemId: number,
): Promise<boolean> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return false;

  const existing = db
    .select()
    .from(listItems)
    .where(and(eq(listItems.id, listItemId), eq(listItems.listId, listId)))
    .get();

  if (!existing) return false;

  db.delete(listItems).where(eq(listItems.id, listItemId)).run();
  return true;
}

export async function togglePacked(
  userId: number,
  tripId: number,
  listId: number,
  listItemId: number,
): Promise<ListItem | null> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return null;

  const existing = db
    .select({ listItem: listItems, item: items })
    .from(listItems)
    .innerJoin(items, eq(listItems.itemId, items.id))
    .where(and(eq(listItems.id, listItemId), eq(listItems.listId, listId)))
    .get();

  if (!existing) return null;

  const updated = db
    .update(listItems)
    .set({ isPacked: !existing.listItem.isPacked, updatedAt: now() })
    .where(eq(listItems.id, listItemId))
    .returning()
    .get();

  return listItemRow(updated, existing.item);
}

export async function updateListItem(
  userId: number,
  tripId: number,
  listId: number,
  listItemId: number,
  input: UpdateListItemInput,
): Promise<ListItem | null> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return null;

  const existing = db
    .select({ listItem: listItems, item: items })
    .from(listItems)
    .innerJoin(items, eq(listItems.itemId, items.id))
    .where(and(eq(listItems.id, listItemId), eq(listItems.listId, listId)))
    .get();

  if (!existing) return null;

  // If changing section, verify new section belongs to this list
  if (input.sectionId !== undefined && input.sectionId !== null) {
    const section = db
      .select()
      .from(listSections)
      .where(and(eq(listSections.id, input.sectionId), eq(listSections.listId, listId)))
      .get();
    if (!section) return null;
  }

  const updateData: Record<string, unknown> = { updatedAt: now() };

  if (input.isPacked !== undefined) updateData.isPacked = input.isPacked;
  if (input.sectionId !== undefined) updateData.sectionId = input.sectionId;
  if (input.sortOrder !== undefined) updateData.sortOrder = input.sortOrder;
  if (input.quantity !== undefined) updateData.quantity = input.quantity;
  if (input.notes !== undefined) updateData.notes = input.notes;

  const updated = db
    .update(listItems)
    .set(updateData)
    .where(eq(listItems.id, listItemId))
    .returning()
    .get();

  return listItemRow(updated, existing.item);
}

export async function reorderListItems(
  userId: number,
  tripId: number,
  listId: number,
  updates: { id: number; sectionId: number | null; sortOrder: number }[],
): Promise<boolean> {
  const owns = await verifyListOwnership(userId, tripId, listId);
  if (!owns) return false;

  // Verify all list_item IDs belong to this list
  const existingItems = db
    .select({ id: listItems.id, sectionId: listItems.sectionId })
    .from(listItems)
    .where(eq(listItems.listId, listId))
    .all();

  const existingIdMap = new Map(existingItems.map((li) => [li.id, li.sectionId]));

  for (const update of updates) {
    if (!existingIdMap.has(update.id)) return false;
  }

  // Validate all destination sectionIds belong to this list (non-null ones)
  const destinationSectionIds = [...new Set(updates.map((u) => u.sectionId).filter((s): s is number => s !== null))];
  if (destinationSectionIds.length > 0) {
    const validSections = db
      .select({ id: listSections.id })
      .from(listSections)
      .where(and(eq(listSections.listId, listId), inArray(listSections.id, destinationSectionIds)))
      .all();
    if (validSections.length !== destinationSectionIds.length) return false;
  }

  // Determine affected sections (both source and destination)
  const affectedSectionIds = new Set<number | null>();
  for (const update of updates) {
    affectedSectionIds.add(update.sectionId);
    // Also add the item's current section (source)
    affectedSectionIds.add(existingIdMap.get(update.id) ?? null);
  }

  // For each affected section, verify the payload includes ALL items in that section
  const updateIdSet = new Set(updates.map((u) => u.id));

  for (const sectionId of affectedSectionIds) {
    const sectionItems = existingItems.filter((li) => li.sectionId === sectionId);
    // Items moving OUT of this section into a different section are accounted for in updates
    // Items staying in this section must be in updates
    // Items moving INTO this section must be in updates
    // So: every item currently in sectionId must either be in updates (with same or different sectionId)
    //      OR not be in updates at all (meaning it stays where it is and its section isn't affected)

    // Actually, the contract says: payload includes every list_item in each affected section.
    // "Affected section" means any section that appears as sectionId in the payload,
    // plus the source sections of moved items.
    // For each affected section, all items that WILL BE in that section after the reorder
    // must be present, PLUS all items currently in that section must be accounted for.

    // Simpler approach: for each affected section, get all items that are currently in it
    // and verify they're all in the payload
    for (const item of sectionItems) {
      if (!updateIdSet.has(item.id)) return false;
    }
  }

  // Check for duplicate IDs
  if (updateIdSet.size !== updates.length) return false;

  const ts = now();

  // Group updates by sectionId and normalize sortOrder to dense 0-based
  const bySectionId = new Map<number | null, { id: number; sortOrder: number }[]>();
  for (const update of updates) {
    const group = bySectionId.get(update.sectionId) ?? [];
    group.push(update);
    bySectionId.set(update.sectionId, group);
  }

  db.transaction((tx) => {
    for (const [sectionId, group] of bySectionId) {
      // Sort by the provided sortOrder to determine relative order
      group.sort((a, b) => a.sortOrder - b.sortOrder);

      for (let i = 0; i < group.length; i++) {
        tx.update(listItems)
          .set({ sectionId, sortOrder: i, updatedAt: ts })
          .where(eq(listItems.id, group[i].id))
          .run();
      }
    }
  });

  return true;
}
