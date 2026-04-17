import { eq, and, asc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  trips,
  tripMembers,
  packingLists,
  listSections,
  listItems,
  items,
} from '../db/schema.js';

/** Verify user owns the trip via trip_members */
async function verifyTripOwnership(userId: number, tripId: number): Promise<boolean> {
  const member = db
    .select()
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, userId)))
    .get();

  return !!member;
}

/** Escape a CSV field (wrap in quotes if it contains comma, quote, or newline) */
function csvField(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(fields: (string | number | boolean | null | undefined)[]): string {
  return fields.map(csvField).join(',');
}

// ─── List-level data fetching ──────────────────────────────────────

interface ListExportRow {
  listName: string;
  sectionName: string;
  itemName: string;
  category: string | null;
  weight: number | null;
  weightUnit: string | null;
  quantity: number;
  isPacked: boolean;
  notes: string | null;
}

function getListExportRows(listId: number): ListExportRow[] {
  const list = db.select().from(packingLists).where(eq(packingLists.id, listId)).get();
  if (!list) return [];

  const sections = db
    .select()
    .from(listSections)
    .where(eq(listSections.listId, listId))
    .orderBy(asc(listSections.sortOrder))
    .all();

  const sectionMap = new Map(sections.map((s) => [s.id, s.name]));

  // Order by section sortOrder (with NULL/uncategorized last), then item sortOrder within section
  const rows = db
    .select({ listItem: listItems, item: items })
    .from(listItems)
    .innerJoin(items, eq(listItems.itemId, items.id))
    .leftJoin(listSections, eq(listItems.sectionId, listSections.id))
    .where(eq(listItems.listId, listId))
    .orderBy(
      sql`CASE WHEN ${listItems.sectionId} IS NULL THEN 1 ELSE 0 END`,
      asc(listSections.sortOrder),
      asc(listItems.sortOrder),
    )
    .all();

  return rows.map(({ listItem, item }) => ({
    listName: list.name,
    sectionName: listItem.sectionId != null
      ? sectionMap.get(listItem.sectionId) ?? 'Uncategorized'
      : 'Uncategorized',
    itemName: item.name,
    category: item.category,
    weight: item.weight,
    weightUnit: item.weightUnit,
    quantity: listItem.quantity,
    isPacked: listItem.isPacked,
    notes: listItem.notes,
  }));
}

// ─── List CSV/JSON ─────────────────────────────────────────────────

export async function exportListAsCsv(
  userId: number,
  listId: number,
): Promise<{ csv: string; listName: string; tripId: number } | null> {
  // Find the list and verify ownership
  const list = db.select().from(packingLists).where(eq(packingLists.id, listId)).get();
  if (!list) return null;

  const owns = await verifyTripOwnership(userId, list.tripId);
  if (!owns) return null;

  const rows = getListExportRows(listId);

  const header = 'List Name,Section,Item Name,Category,Weight,Weight Unit,Quantity,Packed,Notes';
  const lines = [
    header,
    ...rows.map((r) =>
      csvRow([
        r.listName,
        r.sectionName,
        r.itemName,
        r.category,
        r.weight ?? '',
        r.weightUnit ?? '',
        r.quantity,
        r.isPacked,
        r.notes,
      ]),
    ),
  ];

  return { csv: lines.join('\n'), listName: list.name, tripId: list.tripId };
}

export async function exportListAsJson(
  userId: number,
  listId: number,
): Promise<{ json: unknown; listName: string; tripId: number } | null> {
  const list = db.select().from(packingLists).where(eq(packingLists.id, listId)).get();
  if (!list) return null;

  const owns = await verifyTripOwnership(userId, list.tripId);
  if (!owns) return null;

  const sections = db
    .select()
    .from(listSections)
    .where(eq(listSections.listId, listId))
    .orderBy(asc(listSections.sortOrder))
    .all();

  const allItems = db
    .select({ listItem: listItems, item: items })
    .from(listItems)
    .innerJoin(items, eq(listItems.itemId, items.id))
    .where(eq(listItems.listId, listId))
    .orderBy(asc(listItems.sortOrder))
    .all();

  const sectionMap = new Map(sections.map((s) => [s.id, s.name]));

  const jsonData = {
    name: list.name,
    displayWeightUnit: list.displayWeightUnit,
    showSections: list.showSections,
    sections: [
      ...sections.map((s) => ({
        name: s.name,
        sortOrder: s.sortOrder,
        items: allItems
          .filter(({ listItem }) => listItem.sectionId === s.id)
          .map(({ listItem, item }) => ({
            name: item.name,
            category: item.category,
            weight: item.weight,
            weightUnit: item.weightUnit,
            quantity: listItem.quantity,
            isPacked: listItem.isPacked,
            notes: listItem.notes,
          })),
      })),
      {
        name: 'Uncategorized',
        sortOrder: sections.length,
        items: allItems
          .filter(({ listItem }) => listItem.sectionId === null)
          .map(({ listItem, item }) => ({
            name: item.name,
            category: item.category,
            weight: item.weight,
            weightUnit: item.weightUnit,
            quantity: listItem.quantity,
            isPacked: listItem.isPacked,
            notes: listItem.notes,
          })),
      },
    ],
  };

  return { json: jsonData, listName: list.name, tripId: list.tripId };
}

// ─── Trip CSV/JSON ─────────────────────────────────────────────────

export async function exportTripAsCsv(
  userId: number,
  tripId: number,
): Promise<{ csv: string; tripName: string } | null> {
  const trip = db.select().from(trips).where(eq(trips.id, tripId)).get();
  if (!trip) return null;

  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return null;

  const lists = db
    .select()
    .from(packingLists)
    .where(eq(packingLists.tripId, tripId))
    .orderBy(asc(packingLists.sortOrder))
    .all();

  const header = 'Trip Name,List Name,Section,Item Name,Category,Weight,Weight Unit,Quantity,Packed,Notes';
  const lines = [header];

  for (const list of lists) {
    const rows = getListExportRows(list.id);
    for (const r of rows) {
      lines.push(
        csvRow([
          trip.name,
          r.listName,
          r.sectionName,
          r.itemName,
          r.category,
          r.weight ?? '',
          r.weightUnit ?? '',
          r.quantity,
          r.isPacked,
          r.notes,
        ]),
      );
    }
  }

  return { csv: lines.join('\n'), tripName: trip.name };
}

export async function exportTripAsJson(
  userId: number,
  tripId: number,
): Promise<{ json: unknown; tripName: string } | null> {
  const trip = db.select().from(trips).where(eq(trips.id, tripId)).get();
  if (!trip) return null;

  const owns = await verifyTripOwnership(userId, tripId);
  if (!owns) return null;

  const lists = db
    .select()
    .from(packingLists)
    .where(eq(packingLists.tripId, tripId))
    .orderBy(asc(packingLists.sortOrder))
    .all();

  const listsData = lists.map((list) => {
    const sections = db
      .select()
      .from(listSections)
      .where(eq(listSections.listId, list.id))
      .orderBy(asc(listSections.sortOrder))
      .all();

    const allItems = db
      .select({ listItem: listItems, item: items })
      .from(listItems)
      .innerJoin(items, eq(listItems.itemId, items.id))
      .where(eq(listItems.listId, list.id))
      .orderBy(asc(listItems.sortOrder))
      .all();

    return {
      name: list.name,
      displayWeightUnit: list.displayWeightUnit,
      showSections: list.showSections,
      sections: [
        ...sections.map((s) => ({
          name: s.name,
          sortOrder: s.sortOrder,
          items: allItems
            .filter(({ listItem }) => listItem.sectionId === s.id)
            .map(({ listItem, item }) => ({
              name: item.name,
              category: item.category,
              weight: item.weight,
              weightUnit: item.weightUnit,
              quantity: listItem.quantity,
              isPacked: listItem.isPacked,
              notes: listItem.notes,
            })),
        })),
        {
          name: 'Uncategorized',
          sortOrder: sections.length,
          items: allItems
            .filter(({ listItem }) => listItem.sectionId === null)
            .map(({ listItem, item }) => ({
              name: item.name,
              category: item.category,
              weight: item.weight,
              weightUnit: item.weightUnit,
              quantity: listItem.quantity,
              isPacked: listItem.isPacked,
              notes: listItem.notes,
            })),
        },
      ],
    };
  });

  const jsonData = {
    name: trip.name,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    description: trip.description,
    lists: listsData,
  };

  return { json: jsonData, tripName: trip.name };
}

// ─── All Trips CSV/JSON ────────────────────────────────────────────

/** Helper: get all trip IDs owned by the user */
function getUserTripIds(userId: number): number[] {
  const rows = db
    .select({ tripId: tripMembers.tripId })
    .from(tripMembers)
    .where(eq(tripMembers.userId, userId))
    .all();
  return rows.map((r) => r.tripId);
}

export async function exportAllTripsAsCsv(userId: number): Promise<string> {
  const tripIds = getUserTripIds(userId);

  const header = 'Trip Name,List Name,Section,Item Name,Category,Weight,Weight Unit,Quantity,Packed,Notes';
  const lines = [header];

  for (const tripId of tripIds) {
    const trip = db.select().from(trips).where(eq(trips.id, tripId)).get();
    if (!trip) continue;

    const lists = db
      .select()
      .from(packingLists)
      .where(eq(packingLists.tripId, tripId))
      .orderBy(asc(packingLists.sortOrder))
      .all();

    for (const list of lists) {
      const rows = getListExportRows(list.id);
      for (const r of rows) {
        lines.push(
          csvRow([
            trip.name,
            r.listName,
            r.sectionName,
            r.itemName,
            r.category,
            r.weight ?? '',
            r.weightUnit ?? '',
            r.quantity,
            r.isPacked,
            r.notes,
          ]),
        );
      }
    }
  }

  return lines.join('\n');
}

export async function exportAllTripsAsJson(userId: number): Promise<unknown[]> {
  const tripIds = getUserTripIds(userId);
  const result = [];

  for (const tripId of tripIds) {
    const trip = db.select().from(trips).where(eq(trips.id, tripId)).get();
    if (!trip) continue;

    const lists = db
      .select()
      .from(packingLists)
      .where(eq(packingLists.tripId, tripId))
      .orderBy(asc(packingLists.sortOrder))
      .all();

    const listsData = lists.map((list) => {
      const sections = db
        .select()
        .from(listSections)
        .where(eq(listSections.listId, list.id))
        .orderBy(asc(listSections.sortOrder))
        .all();

      const allItems = db
        .select({ listItem: listItems, item: items })
        .from(listItems)
        .innerJoin(items, eq(listItems.itemId, items.id))
        .where(eq(listItems.listId, list.id))
        .orderBy(asc(listItems.sortOrder))
        .all();

      return {
        name: list.name,
        displayWeightUnit: list.displayWeightUnit,
        showSections: list.showSections,
        sections: [
          ...sections.map((s) => ({
            name: s.name,
            sortOrder: s.sortOrder,
            items: allItems
              .filter(({ listItem }) => listItem.sectionId === s.id)
              .map(({ listItem, item }) => ({
                name: item.name,
                category: item.category,
                weight: item.weight,
                weightUnit: item.weightUnit,
                quantity: listItem.quantity,
                isPacked: listItem.isPacked,
                notes: listItem.notes,
              })),
          })),
          {
            name: 'Uncategorized',
            sortOrder: sections.length,
            items: allItems
              .filter(({ listItem }) => listItem.sectionId === null)
              .map(({ listItem, item }) => ({
                name: item.name,
                category: item.category,
                weight: item.weight,
                weightUnit: item.weightUnit,
                quantity: listItem.quantity,
                isPacked: listItem.isPacked,
                notes: listItem.notes,
              })),
          },
        ],
      };
    });

    result.push({
      name: trip.name,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      description: trip.description,
      lists: listsData,
    });
  }

  return result;
}

// ─── Items catalog CSV/JSON ────────────────────────────────────────

export async function exportItemsAsCsv(userId: number): Promise<string> {
  const allItems = db
    .select()
    .from(items)
    .where(eq(items.userId, userId))
    .orderBy(asc(items.name))
    .all();

  // Compute trip count for each item
  const tripCounts = new Map<number, number>();
  for (const item of allItems) {
    const result = db
      .select({ count: sql<number>`COUNT(DISTINCT ${trips.id})` })
      .from(listItems)
      .innerJoin(packingLists, eq(listItems.listId, packingLists.id))
      .innerJoin(trips, eq(packingLists.tripId, trips.id))
      .where(eq(listItems.itemId, item.id))
      .get();
    tripCounts.set(item.id, result?.count ?? 0);
  }

  const header = 'Name,Description,Category,Weight,Weight Unit,Photo URL,Notes,Times Used';
  const lines = [
    header,
    ...allItems.map((item) =>
      csvRow([
        item.name,
        item.description,
        item.category,
        item.weight ?? '',
        item.weightUnit ?? '',
        item.photoUrl,
        item.notes,
        tripCounts.get(item.id) ?? 0,
      ]),
    ),
  ];

  return lines.join('\n');
}

export async function exportItemsAsJson(userId: number): Promise<unknown[]> {
  const allItems = db
    .select()
    .from(items)
    .where(eq(items.userId, userId))
    .orderBy(asc(items.name))
    .all();

  const result = [];
  for (const item of allItems) {
    const countResult = db
      .select({ count: sql<number>`COUNT(DISTINCT ${trips.id})` })
      .from(listItems)
      .innerJoin(packingLists, eq(listItems.listId, packingLists.id))
      .innerJoin(trips, eq(packingLists.tripId, trips.id))
      .where(eq(listItems.itemId, item.id))
      .get();

    result.push({
      name: item.name,
      description: item.description,
      category: item.category,
      weight: item.weight,
      weightUnit: item.weightUnit,
      photoUrl: item.photoUrl,
      notes: item.notes,
      tripCount: countResult?.count ?? 0,
    });
  }

  return result;
}
