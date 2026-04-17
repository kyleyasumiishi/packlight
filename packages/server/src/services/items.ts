import { eq, and, like, desc, asc, sql, type SQL } from 'drizzle-orm';
import type { CreateItemInput, UpdateItemInput, Item } from 'shared';
import { db } from '../db/index.js';
import { items, listItems, packingLists, trips } from '../db/schema.js';

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function itemRow(row: typeof items.$inferSelect, tripCount?: number): Item {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    description: row.description,
    weight: row.weight,
    weightUnit: row.weightUnit as Item['weightUnit'],
    photoUrl: row.photoUrl,
    notes: row.notes,
    category: row.category,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    tripCount,
  };
}

export async function getItems(
  userId: number,
  options?: { search?: string; category?: string; sortBy?: string },
): Promise<Item[]> {
  // Build filter conditions
  const conditions: SQL[] = [eq(items.userId, userId)];

  if (options?.search) {
    conditions.push(like(items.name, `%${options.search}%`));
  }

  if (options?.category) {
    conditions.push(eq(items.category, options.category));
  }

  let query = db
    .select()
    .from(items)
    .where(and(...conditions))
    .$dynamic();

  // Apply sort
  switch (options?.sortBy) {
    case 'name_asc':
      query = query.orderBy(asc(items.name));
      break;
    case 'name_desc':
      query = query.orderBy(desc(items.name));
      break;
    case 'weight_asc':
      query = query.orderBy(asc(items.weight));
      break;
    case 'weight_desc':
      query = query.orderBy(desc(items.weight));
      break;
    default:
      query = query.orderBy(desc(items.updatedAt));
      break;
  }

  const rows = query.all();
  return rows.map((r) => itemRow(r));
}

export async function createItem(userId: number, input: CreateItemInput): Promise<Item> {
  const ts = now();

  const row = db
    .insert(items)
    .values({
      userId,
      name: input.name,
      description: input.description || null,
      weight: input.weight ?? null,
      weightUnit: input.weightUnit ?? null,
      photoUrl: input.photoUrl || null,
      notes: input.notes || null,
      category: input.category || null,
      createdAt: ts,
      updatedAt: ts,
    })
    .returning()
    .get();

  return itemRow(row);
}

export async function getItem(userId: number, itemId: number): Promise<Item | null> {
  const row = db
    .select()
    .from(items)
    .where(and(eq(items.id, itemId), eq(items.userId, userId)))
    .get();

  if (!row) return null;

  // Compute tripCount: COUNT(DISTINCT trips.id) via list_items -> packing_lists -> trips
  const result = db
    .select({ count: sql<number>`COUNT(DISTINCT ${trips.id})` })
    .from(listItems)
    .innerJoin(packingLists, eq(listItems.listId, packingLists.id))
    .innerJoin(trips, eq(packingLists.tripId, trips.id))
    .where(eq(listItems.itemId, itemId))
    .get();

  const tripCount = result?.count ?? 0;

  return itemRow(row, tripCount);
}

/** Get trip names where this item is used (for ItemTripHistory) */
export async function getItemTripHistory(
  userId: number,
  itemId: number,
): Promise<{ tripId: number; tripName: string }[]> {
  const row = db
    .select()
    .from(items)
    .where(and(eq(items.id, itemId), eq(items.userId, userId)))
    .get();

  if (!row) return [];

  const rows = db
    .selectDistinct({ tripId: trips.id, tripName: trips.name })
    .from(listItems)
    .innerJoin(packingLists, eq(listItems.listId, packingLists.id))
    .innerJoin(trips, eq(packingLists.tripId, trips.id))
    .where(eq(listItems.itemId, itemId))
    .orderBy(desc(trips.updatedAt))
    .all();

  return rows;
}

export async function updateItem(
  userId: number,
  itemId: number,
  input: UpdateItemInput,
): Promise<Item | null> {
  const existing = db
    .select()
    .from(items)
    .where(and(eq(items.id, itemId), eq(items.userId, userId)))
    .get();

  if (!existing) return null;

  const updateData: Record<string, unknown> = { updatedAt: now() };

  if (input.name !== undefined) updateData.name = input.name;
  if (input.description !== undefined) updateData.description = input.description || null;
  if (input.weight !== undefined) updateData.weight = input.weight;
  if (input.weightUnit !== undefined) updateData.weightUnit = input.weightUnit;
  if (input.photoUrl !== undefined) updateData.photoUrl = input.photoUrl || null;
  if (input.notes !== undefined) updateData.notes = input.notes || null;
  if (input.category !== undefined) updateData.category = input.category || null;

  const updated = db
    .update(items)
    .set(updateData)
    .where(eq(items.id, itemId))
    .returning()
    .get();

  return itemRow(updated);
}

export async function deleteItem(userId: number, itemId: number): Promise<boolean> {
  const existing = db
    .select()
    .from(items)
    .where(and(eq(items.id, itemId), eq(items.userId, userId)))
    .get();

  if (!existing) return false;

  db.delete(items).where(eq(items.id, itemId)).run();
  return true;
}

/** Lightweight search for AddItemDropdown — returns id, name, category, weight, weightUnit */
export async function searchItems(
  userId: number,
  query: string,
): Promise<Pick<Item, 'id' | 'name' | 'category' | 'weight' | 'weightUnit'>[]> {
  const searchTerm = `%${query}%`;

  const rows = db
    .select({
      id: items.id,
      name: items.name,
      category: items.category,
      weight: items.weight,
      weightUnit: items.weightUnit,
    })
    .from(items)
    .where(and(eq(items.userId, userId), like(items.name, searchTerm)))
    .orderBy(asc(items.name))
    .limit(20)
    .all();

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    weight: r.weight,
    weightUnit: r.weightUnit as Item['weightUnit'],
  }));
}

/** Get distinct categories for the user (for autocomplete) */
export async function getCategories(userId: number): Promise<string[]> {
  const rows = db
    .selectDistinct({ category: items.category })
    .from(items)
    .where(and(eq(items.userId, userId), sql`${items.category} IS NOT NULL AND ${items.category} != ''`))
    .orderBy(asc(items.category))
    .all();

  return rows.map((r) => r.category!);
}
