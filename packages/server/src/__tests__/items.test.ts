// Set test env vars BEFORE any imports
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_URL = ':memory:';

import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { eq } from 'drizzle-orm';
import { db, sqlite } from '../db/index.js';
import { items, listItems, packingLists, trips, tripMembers } from '../db/schema.js';
import { app } from '../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let authCookie: string[];
let userId: number;

async function registerAndLogin(
  username = 'itemuser',
  email = 'item@test.com',
): Promise<{ cookies: string[]; userId: number }> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, email, password: 'password123' });
  return {
    cookies: res.headers['set-cookie'] as unknown as string[],
    userId: res.body.data.user.id,
  };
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
  userId = auth.userId;
});

describe('Item routes', () => {
  describe('POST /api/items', () => {
    it('creates item for user', async () => {
      const res = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'T-Shirt', weight: 150, weightUnit: 'g', category: 'Clothing' });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('T-Shirt');
      expect(res.body.data.weight).toBe(150);
      expect(res.body.data.weightUnit).toBe('g');
      expect(res.body.data.category).toBe('Clothing');
      expect(res.body.data.userId).toBe(userId);
    });

    it('returns 400 for missing name', async () => {
      const res = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ weight: 100 });

      expect(res.status).toBe(400);
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post('/api/items')
        .send({ name: 'Test' });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/items', () => {
    it('returns only user\'s items', async () => {
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Item A' });
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Item B' });

      const res = await request(app)
        .get('/api/items')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
    });

    it('does not return other users\' items', async () => {
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'My Item' });

      const other = await registerAndLogin('other', 'other@test.com');
      const res = await request(app)
        .get('/api/items')
        .set('Cookie', other.cookies);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });

    it('search filters by name substring', async () => {
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Arc\'teryx Jacket' });
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Toothbrush' });

      const res = await request(app)
        .get('/api/items?search=jacket')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe('Arc\'teryx Jacket');
    });

    it('search filters by category', async () => {
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Jacket', category: 'Clothing' });
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Headlamp', category: 'Electronics' });

      const res = await request(app)
        .get('/api/items?category=Clothing')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe('Jacket');
    });
  });

  describe('GET /api/items/:id', () => {
    it('returns item with tripCount via JOIN', async () => {
      // Create an item
      const itemRes = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Headlamp', weight: 50, weightUnit: 'g' });
      const itemId = itemRes.body.data.id;

      // Create two trips with packing lists that include this item
      const ts = Math.floor(Date.now() / 1000);

      const trip1 = db.insert(trips).values({
        name: 'Trip 1', createdByUserId: userId, createdAt: ts, updatedAt: ts,
      }).returning().get();
      db.insert(tripMembers).values({
        tripId: trip1.id, userId, role: 'owner', joinedAt: ts,
      }).run();
      const list1 = db.insert(packingLists).values({
        tripId: trip1.id, name: 'Gear', sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).returning().get();
      db.insert(listItems).values({
        listId: list1.id, itemId, sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).run();

      const trip2 = db.insert(trips).values({
        name: 'Trip 2', createdByUserId: userId, createdAt: ts, updatedAt: ts,
      }).returning().get();
      db.insert(tripMembers).values({
        tripId: trip2.id, userId, role: 'owner', joinedAt: ts,
      }).run();
      const list2 = db.insert(packingLists).values({
        tripId: trip2.id, name: 'Gear', sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).returning().get();
      // Add same item twice in same trip — should still count as 1 trip
      db.insert(listItems).values({
        listId: list2.id, itemId, sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).run();
      db.insert(listItems).values({
        listId: list2.id, itemId, sortOrder: 1, createdAt: ts, updatedAt: ts,
      }).run();

      const res = await request(app)
        .get(`/api/items/${itemId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Headlamp');
      expect(res.body.data.tripCount).toBe(2); // 2 distinct trips
      expect(res.body.data.tripHistory).toHaveLength(2);
    });

    it('returns 404 for other user\'s item', async () => {
      const itemRes = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'My Item' });

      const other = await registerAndLogin('other2', 'other2@test.com');
      const res = await request(app)
        .get(`/api/items/${itemRes.body.data.id}`)
        .set('Cookie', other.cookies);

      expect(res.status).toBe(404);
    });

    it('returns 404 for non-existent item', async () => {
      const res = await request(app)
        .get('/api/items/99999')
        .set('Cookie', authCookie);

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/items/:id', () => {
    it('updates fields and bumps updatedAt', async () => {
      const itemRes = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Old Name', weight: 100, weightUnit: 'g' });
      const itemId = itemRes.body.data.id;
      const originalUpdatedAt = itemRes.body.data.updatedAt;

      await new Promise((r) => setTimeout(r, 1100));

      const res = await request(app)
        .put(`/api/items/${itemId}`)
        .set('Cookie', authCookie)
        .send({ name: 'New Name', weight: 200 });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('New Name');
      expect(res.body.data.weight).toBe(200);
      expect(res.body.data.updatedAt).toBeGreaterThanOrEqual(originalUpdatedAt);
    });

    it('returns 404 for other user\'s item', async () => {
      const itemRes = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'My Item' });

      const other = await registerAndLogin('other3', 'other3@test.com');
      const res = await request(app)
        .put(`/api/items/${itemRes.body.data.id}`)
        .set('Cookie', other.cookies)
        .send({ name: 'Stolen' });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/items/:id', () => {
    it('removes item and cascades list_items', async () => {
      const itemRes = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Doomed Item' });
      const itemId = itemRes.body.data.id;

      // Add to a list
      const ts = Math.floor(Date.now() / 1000);
      const trip = db.insert(trips).values({
        name: 'Trip', createdByUserId: userId, createdAt: ts, updatedAt: ts,
      }).returning().get();
      db.insert(tripMembers).values({
        tripId: trip.id, userId, role: 'owner', joinedAt: ts,
      }).run();
      const list = db.insert(packingLists).values({
        tripId: trip.id, name: 'Gear', sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).returning().get();
      db.insert(listItems).values({
        listId: list.id, itemId, sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).run();

      const res = await request(app)
        .delete(`/api/items/${itemId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);

      // Verify cascade
      const itemRow = db.select().from(items).where(eq(items.id, itemId)).get();
      expect(itemRow).toBeUndefined();

      const liRows = db.select().from(listItems).where(eq(listItems.itemId, itemId)).all();
      expect(liRows).toHaveLength(0);
    });

    it('returns 404 for other user\'s item', async () => {
      const itemRes = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'My Item' });

      const other = await registerAndLogin('other4', 'other4@test.com');
      const res = await request(app)
        .delete(`/api/items/${itemRes.body.data.id}`)
        .set('Cookie', other.cookies);

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/items/search', () => {
    it('returns lightweight results matching query', async () => {
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Arc\'teryx Jacket', weight: 340, weightUnit: 'g', category: 'Clothing' });
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Toothbrush', weight: 20, weightUnit: 'g', category: 'Toiletries' });

      const res = await request(app)
        .get('/api/items/search?q=arc')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe('Arc\'teryx Jacket');
      expect(res.body.data[0].weight).toBe(340);
      expect(res.body.data[0].category).toBe('Clothing');
      // Should not include full item fields like description, notes, etc.
      expect(res.body.data[0].description).toBeUndefined();
      expect(res.body.data[0].notes).toBeUndefined();
    });

    it('does not return other users\' items', async () => {
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'My Jacket' });

      const other = await registerAndLogin('other5', 'other5@test.com');
      const res = await request(app)
        .get('/api/items/search?q=jacket')
        .set('Cookie', other.cookies);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });

    it('returns empty array for empty query', async () => {
      const res = await request(app)
        .get('/api/items/search?q=')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });
  });

  describe('GET /api/items/categories', () => {
    it('returns distinct categories', async () => {
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Jacket', category: 'Clothing' });
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Pants', category: 'Clothing' });
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Headlamp', category: 'Electronics' });
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'No Category' });

      const res = await request(app)
        .get('/api/items/categories')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data).toContain('Clothing');
      expect(res.body.data).toContain('Electronics');
    });
  });
});
