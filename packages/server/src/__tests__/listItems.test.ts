import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db, sqlite } from '../db/index.js';
import { listItems } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { app } from '../app.js';

// Mock global fetch (weather service uses it)
vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let authCookie: string[];
let tripId: number;
let listId: number;

async function registerAndLogin(): Promise<{ cookies: string[] }> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username: 'liuser', email: 'li@test.com', password: 'password123' });
  return {
    cookies: res.headers['set-cookie'] as unknown as string[],
  };
}

async function createTestTrip(cookies: string[]) {
  const res = await request(app)
    .post('/api/trips')
    .set('Cookie', cookies)
    .send({ name: 'Test Trip' });
  return res.body.data.id as number;
}

async function createTestList(cookies: string[], tid: number) {
  const res = await request(app)
    .post(`/api/trips/${tid}/lists`)
    .set('Cookie', cookies)
    .send({ name: 'My Pack' });
  return res.body.data.id as number;
}

async function createTestSection(cookies: string[], tid: number, lid: number, name = 'Clothing') {
  const res = await request(app)
    .post(`/api/trips/${tid}/lists/${lid}/sections`)
    .set('Cookie', cookies)
    .send({ name });
  return res.body.data.id as number;
}

async function createTestItem(cookies: string[], name = 'Test Item', weight?: number, weightUnit?: string) {
  const body: Record<string, unknown> = { name };
  if (weight !== undefined) body.weight = weight;
  if (weightUnit !== undefined) body.weightUnit = weightUnit;
  const res = await request(app)
    .post('/api/items')
    .set('Cookie', cookies)
    .send(body);
  return res.body.data.id as number;
}

function addToListUrl(tid: number, lid: number) {
  return `/api/trips/${tid}/lists/${lid}/list-items`;
}

function listItemUrl(tid: number, lid: number, liId: number) {
  return `/api/trips/${tid}/lists/${lid}/list-items/${liId}`;
}

beforeAll(() => {
  migrate(db, { migrationsFolder: path.join(__dirname, '../db/migrations') });
});

beforeEach(async () => {
  sqlite.exec('DELETE FROM password_reset_tokens');
  sqlite.exec('DELETE FROM api_keys');
  sqlite.exec('DELETE FROM list_items');
  sqlite.exec('DELETE FROM list_sections');
  sqlite.exec('DELETE FROM packing_lists');
  sqlite.exec('DELETE FROM trip_members');
  sqlite.exec('DELETE FROM trips');
  sqlite.exec('DELETE FROM items');
  sqlite.exec('DELETE FROM users');

  const auth = await registerAndLogin();
  authCookie = auth.cookies;
  tripId = await createTestTrip(authCookie);
  listId = await createTestList(authCookie, tripId);
});

describe('List item routes', () => {
  describe('POST /api/trips/:tripId/lists/:listId/list-items', () => {
    it('adds item to correct section', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId);
      const itemId = await createTestItem(authCookie, 'Jacket', 340, 'g');

      const res = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId, sectionId });

      expect(res.status).toBe(201);
      expect(res.body.data.itemId).toBe(itemId);
      expect(res.body.data.sectionId).toBe(sectionId);
      expect(res.body.data.isPacked).toBe(false);
      expect(res.body.data.quantity).toBe(1);
      expect(res.body.data.sortOrder).toBe(0);
      expect(res.body.data.item.name).toBe('Jacket');
      expect(res.body.data.item.weight).toBe(340);
    });

    it('adds item to uncategorized when no sectionId', async () => {
      const itemId = await createTestItem(authCookie, 'Toothbrush');

      const res = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });

      expect(res.status).toBe(201);
      expect(res.body.data.sectionId).toBe(null);
    });

    it('allows same item multiple times in same list', async () => {
      const sectionId1 = await createTestSection(authCookie, tripId, listId, 'Packed');
      const sectionId2 = await createTestSection(authCookie, tripId, listId, 'Wearing');
      const itemId = await createTestItem(authCookie, 'Shirt');

      const res1 = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId, sectionId: sectionId1 });

      const res2 = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId, sectionId: sectionId2 });

      expect(res1.status).toBe(201);
      expect(res2.status).toBe(201);
      expect(res1.body.data.id).not.toBe(res2.body.data.id);
      expect(res1.body.data.itemId).toBe(itemId);
      expect(res2.body.data.itemId).toBe(itemId);
    });

    it('sets sortOrder to max+1 within section', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId);
      const item1 = await createTestItem(authCookie, 'Item 1');
      const item2 = await createTestItem(authCookie, 'Item 2');
      const item3 = await createTestItem(authCookie, 'Item 3');

      await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId: item1, sectionId });

      await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId: item2, sectionId });

      const res3 = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId: item3, sectionId });

      expect(res3.body.data.sortOrder).toBe(2);
    });

    it('adding to Uncategorized does not modify sectionId of items in other sections', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId, 'Clothes');
      const laptopId = await createTestItem(authCookie, 'Laptop');
      const newItemId = await createTestItem(authCookie, 'New Item');

      // Add Laptop to Clothes section
      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId: laptopId, sectionId });

      const laptopListItemId = addRes.body.data.id;
      expect(addRes.body.data.sectionId).toBe(sectionId);

      // Add new item to Uncategorized (sectionId = null)
      await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId: newItemId, sectionId: null });

      // Verify Laptop is still in Clothes
      const laptopRow = db
        .select()
        .from(listItems)
        .where(eq(listItems.id, laptopListItemId))
        .get();

      expect(laptopRow!.sectionId).toBe(sectionId);
    });

    it('returns 404 for item not owned by user', async () => {
      // Register second user and create item
      const res2 = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other', email: 'other@test.com', password: 'password123' });
      const otherCookies = res2.headers['set-cookie'] as unknown as string[];
      const otherItemId = await createTestItem(otherCookies, 'Other Item');

      const res = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId: otherItemId });

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/trips/:tripId/lists/:listId/list-items/:id', () => {
    it('updates quantity', async () => {
      const itemId = await createTestItem(authCookie, 'Socks');
      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });
      const liId = addRes.body.data.id;

      const res = await request(app)
        .put(listItemUrl(tripId, listId, liId))
        .set('Cookie', authCookie)
        .send({ quantity: 3 });

      expect(res.status).toBe(200);
      expect(res.body.data.quantity).toBe(3);
    });

    it('rejects update with sectionId from a different list', async () => {
      // Create second list with a section
      const list2Res = await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie)
        .send({ name: 'Other List' });
      const list2Id = list2Res.body.data.id;
      const otherSectionId = await createTestSection(authCookie, tripId, list2Id, 'Foreign');

      const itemId = await createTestItem(authCookie, 'Sneaky Item');
      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });
      const liId = addRes.body.data.id;

      // Try to move to a section belonging to a different list
      const res = await request(app)
        .put(listItemUrl(tripId, listId, liId))
        .set('Cookie', authCookie)
        .send({ sectionId: otherSectionId });

      expect(res.status).toBe(404);
    });

    it('bumps updatedAt', async () => {
      const itemId = await createTestItem(authCookie, 'Belt');
      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });
      const liId = addRes.body.data.id;
      const originalUpdatedAt = addRes.body.data.updatedAt;

      await new Promise((r) => setTimeout(r, 1100));

      const res = await request(app)
        .put(listItemUrl(tripId, listId, liId))
        .set('Cookie', authCookie)
        .send({ quantity: 2 });

      expect(res.body.data.updatedAt).toBeGreaterThan(originalUpdatedAt);
    });
  });

  describe('DELETE /api/trips/:tripId/lists/:listId/list-items/:id', () => {
    it('removes row', async () => {
      const itemId = await createTestItem(authCookie, 'Hat');
      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });
      const liId = addRes.body.data.id;

      const res = await request(app)
        .delete(listItemUrl(tripId, listId, liId))
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);

      // Verify gone
      const rows = db.select().from(listItems).where(eq(listItems.id, liId)).all();
      expect(rows).toHaveLength(0);
    });
  });

  describe('togglePacked (via PUT isPacked)', () => {
    it('flips isPacked', async () => {
      const itemId = await createTestItem(authCookie, 'Charger');
      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });
      const liId = addRes.body.data.id;

      expect(addRes.body.data.isPacked).toBe(false);

      const res = await request(app)
        .put(listItemUrl(tripId, listId, liId))
        .set('Cookie', authCookie)
        .send({ isPacked: true });

      expect(res.status).toBe(200);
      expect(res.body.data.isPacked).toBe(true);
    });

    it('bumps updatedAt on toggle', async () => {
      const itemId = await createTestItem(authCookie, 'Headphones');
      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });
      const liId = addRes.body.data.id;
      const originalUpdatedAt = addRes.body.data.updatedAt;

      await new Promise((r) => setTimeout(r, 1100));

      const res = await request(app)
        .put(listItemUrl(tripId, listId, liId))
        .set('Cookie', authCookie)
        .send({ isPacked: true });

      expect(res.body.data.updatedAt).toBeGreaterThan(originalUpdatedAt);
    });
  });

  describe('PUT /api/trips/:tripId/lists/:listId/list-items/reorder', () => {
    it('updates sectionId and sortOrder correctly', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId);
      const item1 = await createTestItem(authCookie, 'A');
      const item2 = await createTestItem(authCookie, 'B');
      const item3 = await createTestItem(authCookie, 'C');

      const add1 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item1, sectionId });
      const add2 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item2, sectionId });
      const add3 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item3, sectionId });

      const li1 = add1.body.data.id;
      const li2 = add2.body.data.id;
      const li3 = add3.body.data.id;

      // Reverse order
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [
            { id: li3, sectionId, sortOrder: 0 },
            { id: li2, sectionId, sortOrder: 1 },
            { id: li1, sectionId, sortOrder: 2 },
          ],
        });

      expect(res.status).toBe(200);

      // Verify new order
      const getRes = await request(app)
        .get(addToListUrl(tripId, listId))
        .set('Cookie', authCookie);

      const itemsInSection = getRes.body.data.filter((li: { sectionId: number }) => li.sectionId === sectionId);
      expect(itemsInSection[0].id).toBe(li3);
      expect(itemsInSection[1].id).toBe(li2);
      expect(itemsInSection[2].id).toBe(li1);
    });

    it('normalizes sortOrder to dense zero-based integers per section', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId);
      const item1 = await createTestItem(authCookie, 'X');
      const item2 = await createTestItem(authCookie, 'Y');

      const add1 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item1, sectionId });
      const add2 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item2, sectionId });

      // Send non-contiguous sortOrder values (10, 20)
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [
            { id: add1.body.data.id, sectionId, sortOrder: 10 },
            { id: add2.body.data.id, sectionId, sortOrder: 20 },
          ],
        });

      expect(res.status).toBe(200);

      // Verify normalized to 0, 1
      const getRes = await request(app).get(addToListUrl(tripId, listId)).set('Cookie', authCookie);
      const sItems = getRes.body.data.filter((li: { sectionId: number }) => li.sectionId === sectionId);
      expect(sItems[0].sortOrder).toBe(0);
      expect(sItems[1].sortOrder).toBe(1);
    });

    it('bumps updatedAt on affected items', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId);
      const item1 = await createTestItem(authCookie, 'P');
      const item2 = await createTestItem(authCookie, 'Q');

      const add1 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item1, sectionId });
      const add2 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item2, sectionId });

      const originalUpdatedAt = add1.body.data.updatedAt;

      await new Promise((r) => setTimeout(r, 1100));

      await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [
            { id: add2.body.data.id, sectionId, sortOrder: 0 },
            { id: add1.body.data.id, sectionId, sortOrder: 1 },
          ],
        });

      const getRes = await request(app).get(addToListUrl(tripId, listId)).set('Cookie', authCookie);
      for (const li of getRes.body.data) {
        expect(li.updatedAt).toBeGreaterThan(originalUpdatedAt);
      }
    });

    it('rejects update for list_item not in this list', async () => {
      // Create second list
      const list2Res = await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie)
        .send({ name: 'Other List' });
      const list2Id = list2Res.body.data.id;

      const item1 = await createTestItem(authCookie, 'Wrong');
      const add1 = await request(app).post(addToListUrl(tripId, list2Id)).set('Cookie', authCookie).send({ itemId: item1 });

      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [{ id: add1.body.data.id, sectionId: null, sortOrder: 0 }],
        });

      expect(res.status).toBe(400);
    });

    it('rejects reorder with sectionId from a different list', async () => {
      // Create a section in a DIFFERENT list
      const list2Res = await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie)
        .send({ name: 'Other List' });
      const list2Id = list2Res.body.data.id;
      const otherSectionId = await createTestSection(authCookie, tripId, list2Id, 'Foreign Section');

      // Add an item to our list (uncategorized)
      const itemId = await createTestItem(authCookie, 'Sneaky');
      const addRes = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId });

      // Try to move it to the foreign section via reorder
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [{ id: addRes.body.data.id, sectionId: otherSectionId, sortOrder: 0 }],
        });

      expect(res.status).toBe(400);
    });

    it('moves item to different section correctly', async () => {
      const sectionA = await createTestSection(authCookie, tripId, listId, 'Section A');
      const sectionB = await createTestSection(authCookie, tripId, listId, 'Section B');
      const item1 = await createTestItem(authCookie, 'Move Me');
      const item2 = await createTestItem(authCookie, 'Stay Here');

      const add1 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item1, sectionId: sectionA });
      const add2 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item2, sectionId: sectionA });

      // Move item1 from section A to section B; item2 stays in section A
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [
            { id: add1.body.data.id, sectionId: sectionB, sortOrder: 0 },
            { id: add2.body.data.id, sectionId: sectionA, sortOrder: 0 },
          ],
        });

      expect(res.status).toBe(200);

      // Verify item1 is now in section B
      const getRes = await request(app).get(addToListUrl(tripId, listId)).set('Cookie', authCookie);
      const moved = getRes.body.data.find((li: { id: number }) => li.id === add1.body.data.id);
      const stayed = getRes.body.data.find((li: { id: number }) => li.id === add2.body.data.id);
      expect(moved.sectionId).toBe(sectionB);
      expect(stayed.sectionId).toBe(sectionA);
    });

    it('preserves other items sortOrder in destination section', async () => {
      const sectionA = await createTestSection(authCookie, tripId, listId, 'Source');
      const sectionB = await createTestSection(authCookie, tripId, listId, 'Dest');
      const itemA1 = await createTestItem(authCookie, 'A1');
      const itemB1 = await createTestItem(authCookie, 'B1');
      const itemB2 = await createTestItem(authCookie, 'B2');

      const addA1 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: itemA1, sectionId: sectionA });
      const addB1 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: itemB1, sectionId: sectionB });
      const addB2 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: itemB2, sectionId: sectionB });

      // Move A1 into section B at position 1 (between B1 and B2)
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [
            { id: addB1.body.data.id, sectionId: sectionB, sortOrder: 0 },
            { id: addA1.body.data.id, sectionId: sectionB, sortOrder: 1 },
            { id: addB2.body.data.id, sectionId: sectionB, sortOrder: 2 },
          ],
        });

      expect(res.status).toBe(200);

      // Verify order in section B
      const getRes = await request(app).get(addToListUrl(tripId, listId)).set('Cookie', authCookie);
      const sectionBItems = getRes.body.data
        .filter((li: { sectionId: number }) => li.sectionId === sectionB)
        .sort((a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder);

      expect(sectionBItems).toHaveLength(3);
      expect(sectionBItems[0].id).toBe(addB1.body.data.id);
      expect(sectionBItems[1].id).toBe(addA1.body.data.id);
      expect(sectionBItems[2].id).toBe(addB2.body.data.id);
    });

    it('rejects request if payload is missing items from an affected section', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId);
      const item1 = await createTestItem(authCookie, 'M1');
      const item2 = await createTestItem(authCookie, 'M2');
      const item3 = await createTestItem(authCookie, 'M3');

      const add1 = await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item1, sectionId });
      await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item2, sectionId });
      await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item3, sectionId });

      // Only send 1 of 3 items in the section
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/reorder`)
        .set('Cookie', authCookie)
        .send({
          updates: [{ id: add1.body.data.id, sectionId, sortOrder: 0 }],
        });

      expect(res.status).toBe(400);
    });
  });

  describe('Weight computation', () => {
    it('null weight + quantity > 1 contributes 0 to totals and displays correctly', async () => {
      // Create item with no weight
      const itemId = await createTestItem(authCookie, 'No Weight Item');

      const addRes = await request(app)
        .post(addToListUrl(tripId, listId))
        .set('Cookie', authCookie)
        .send({ itemId });
      const liId = addRes.body.data.id;

      // Set quantity to 3
      await request(app)
        .put(listItemUrl(tripId, listId, liId))
        .set('Cookie', authCookie)
        .send({ quantity: 3 });

      // Check list stats — totalWeight should be null (no items with weight)
      const listRes = await request(app)
        .get(`/api/trips/${tripId}/lists/${listId}`)
        .set('Cookie', authCookie);

      expect(listRes.body.data.totalWeight).toBe(null);
      expect(listRes.body.data.totalCount).toBe(1);
    });
  });

  describe('GET /api/trips/:tripId/lists/:listId/list-items', () => {
    it('returns items grouped by section', async () => {
      const sectionId = await createTestSection(authCookie, tripId, listId);
      const item1 = await createTestItem(authCookie, 'In Section', 100, 'g');
      const item2 = await createTestItem(authCookie, 'Uncategorized', 50, 'g');

      await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item1, sectionId });
      await request(app).post(addToListUrl(tripId, listId)).set('Cookie', authCookie).send({ itemId: item2 });

      const res = await request(app)
        .get(addToListUrl(tripId, listId))
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      const inSection = res.body.data.find((li: { sectionId: number | null }) => li.sectionId === sectionId);
      const uncategorized = res.body.data.find((li: { sectionId: number | null }) => li.sectionId === null);
      expect(inSection.item.name).toBe('In Section');
      expect(uncategorized.item.name).toBe('Uncategorized');
    });
  });
});
