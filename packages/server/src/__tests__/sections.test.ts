// Set test env vars BEFORE any imports
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_URL = ':memory:';

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db, sqlite } from '../db/index.js';
import { listItems, items } from '../db/schema.js';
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
    .send({ username: 'secuser', email: 'sec@test.com', password: 'password123' });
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
  return res;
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

describe('Section routes', () => {
  describe('POST /api/trips/:tripId/lists/:listId/sections', () => {
    it('creates section under list user owns', async () => {
      const res = await createTestSection(authCookie, tripId, listId);

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Clothing');
      expect(res.body.data.listId).toBe(listId);
      expect(res.body.data.sortOrder).toBe(0);
    });

    it('auto-increments sortOrder', async () => {
      await createTestSection(authCookie, tripId, listId, 'A');
      const res2 = await createTestSection(authCookie, tripId, listId, 'B');
      const res3 = await createTestSection(authCookie, tripId, listId, 'C');

      expect(res2.body.data.sortOrder).toBe(1);
      expect(res3.body.data.sortOrder).toBe(2);
    });

    it('returns 404 for list user does not own', async () => {
      const res2 = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other2', email: 'other2@test.com', password: 'password123' });
      const otherCookies = res2.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .post(`/api/trips/${tripId}/lists/${listId}/sections`)
        .set('Cookie', otherCookies)
        .send({ name: 'Hacked' });

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/trips/:tripId/lists/:listId/sections', () => {
    it('returns sections ordered by sortOrder', async () => {
      await createTestSection(authCookie, tripId, listId, 'First');
      await createTestSection(authCookie, tripId, listId, 'Second');

      const res = await request(app)
        .get(`/api/trips/${tripId}/lists/${listId}/sections`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].name).toBe('First');
      expect(res.body.data[1].name).toBe('Second');
    });
  });

  describe('PUT /api/trips/:tripId/lists/:listId/sections/:sectionId', () => {
    it('renames section and bumps updatedAt', async () => {
      const createRes = await createTestSection(authCookie, tripId, listId);
      const sectionId = createRes.body.data.id;
      const originalUpdatedAt = createRes.body.data.updatedAt;

      await new Promise((r) => setTimeout(r, 1100));

      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/sections/${sectionId}`)
        .set('Cookie', authCookie)
        .send({ name: 'Electronics' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Electronics');
      expect(res.body.data.updatedAt).toBeGreaterThan(originalUpdatedAt);
    });

    it('returns 404 for non-existent section', async () => {
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/sections/99999`)
        .set('Cookie', authCookie)
        .send({ name: 'Ghost' });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/trips/:tripId/lists/:listId/sections/:sectionId', () => {
    it('deletes section and sets sectionId = null on its list_items (ON DELETE SET NULL)', async () => {
      const createRes = await createTestSection(authCookie, tripId, listId);
      const sectionId = createRes.body.data.id;

      // Create an item and add it to the list in this section
      const itemRes = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Test Item' });
      const itemId = itemRes.body.data.id;

      // Directly insert a list_item for this test
      const ts = Math.floor(Date.now() / 1000);
      db.insert(listItems)
        .values({
          listId,
          itemId,
          sectionId,
          sortOrder: 0,
          createdAt: ts,
          updatedAt: ts,
        })
        .run();

      // Delete the section
      const res = await request(app)
        .delete(`/api/trips/${tripId}/lists/${listId}/sections/${sectionId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);

      // Verify list_item still exists but sectionId is null
      const remaining = db.select().from(listItems).where(eq(listItems.listId, listId)).all();
      expect(remaining).toHaveLength(1);
      expect(remaining[0].sectionId).toBeNull();
    });
  });

  describe('PUT /api/trips/:tripId/lists/:listId/sections/reorder', () => {
    it('updates sortOrder for all sections', async () => {
      const r1 = await createTestSection(authCookie, tripId, listId, 'A');
      const r2 = await createTestSection(authCookie, tripId, listId, 'B');
      const r3 = await createTestSection(authCookie, tripId, listId, 'C');

      const id1 = r1.body.data.id;
      const id2 = r2.body.data.id;
      const id3 = r3.body.data.id;

      // Reverse order
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/sections/reorder`)
        .set('Cookie', authCookie)
        .send({ orderedIds: [id3, id2, id1] });

      expect(res.status).toBe(200);

      // Verify new order
      const secRes = await request(app)
        .get(`/api/trips/${tripId}/lists/${listId}/sections`)
        .set('Cookie', authCookie);

      expect(secRes.body.data[0].id).toBe(id3);
      expect(secRes.body.data[1].id).toBe(id2);
      expect(secRes.body.data[2].id).toBe(id1);
    });

    it('bumps updatedAt on affected sections', async () => {
      const r1 = await createTestSection(authCookie, tripId, listId, 'A');
      const r2 = await createTestSection(authCookie, tripId, listId, 'B');
      const originalUpdatedAt = r1.body.data.updatedAt;

      await new Promise((r) => setTimeout(r, 1100));

      await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/sections/reorder`)
        .set('Cookie', authCookie)
        .send({ orderedIds: [r2.body.data.id, r1.body.data.id] });

      // Verify updatedAt bumped
      const secRes = await request(app)
        .get(`/api/trips/${tripId}/lists/${listId}/sections`)
        .set('Cookie', authCookie);

      expect(secRes.body.data[0].updatedAt).toBeGreaterThan(originalUpdatedAt);
    });

    it('rejects reorder with invalid section IDs', async () => {
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/sections/reorder`)
        .set('Cookie', authCookie)
        .send({ orderedIds: [99999] });

      expect(res.status).toBe(400);
    });
  });
});
