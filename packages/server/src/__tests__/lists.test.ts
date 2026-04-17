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
import { packingLists, listSections, listItems } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { app } from '../app.js';

// Mock global fetch (weather service uses it)
vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let authCookie: string[];
let tripId: number;

async function registerAndLogin(): Promise<{ cookies: string[]; userId: number }> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username: 'listuser', email: 'list@test.com', password: 'password123' });
  return {
    cookies: res.headers['set-cookie'] as unknown as string[],
    userId: res.body.data.user.id,
  };
}

async function createTestTrip(cookies: string[]) {
  const res = await request(app)
    .post('/api/trips')
    .set('Cookie', cookies)
    .send({ name: 'Test Trip' });
  return res.body.data.id as number;
}

async function createTestList(cookies: string[], tid: number, name = 'My Pack') {
  const res = await request(app)
    .post(`/api/trips/${tid}/lists`)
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
});

describe('List routes', () => {
  describe('POST /api/trips/:tripId/lists', () => {
    it('creates list under trip owned by user', async () => {
      const res = await createTestList(authCookie, tripId);

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('My Pack');
      expect(res.body.data.tripId).toBe(tripId);
      expect(res.body.data.sortOrder).toBe(0);
      expect(res.body.data.showSections).toBe(true);
      expect(res.body.data.displayWeightUnit).toBe('lb');
      expect(res.body.data.totalCount).toBe(0);
      expect(res.body.data.packedCount).toBe(0);
    });

    it('auto-increments sortOrder', async () => {
      await createTestList(authCookie, tripId, 'List 1');
      const res2 = await createTestList(authCookie, tripId, 'List 2');
      const res3 = await createTestList(authCookie, tripId, 'List 3');

      expect(res2.body.data.sortOrder).toBe(1);
      expect(res3.body.data.sortOrder).toBe(2);
    });

    it('returns 404 for trip user does not own', async () => {
      // Register a second user
      const res2 = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other', email: 'other@test.com', password: 'password123' });
      const otherCookies = res2.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', otherCookies)
        .send({ name: 'Hacked List' });

      expect(res.status).toBe(404);
    });

    it('returns 400 for missing name', async () => {
      const res = await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie)
        .send({});

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/trips/:tripId/lists', () => {
    it('returns lists ordered by sortOrder', async () => {
      await createTestList(authCookie, tripId, 'First');
      await createTestList(authCookie, tripId, 'Second');

      const res = await request(app)
        .get(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].name).toBe('First');
      expect(res.body.data[1].name).toBe('Second');
    });
  });

  describe('GET /api/trips/:tripId/lists/:listId', () => {
    it('returns a single list with stats', async () => {
      const createRes = await createTestList(authCookie, tripId);
      const listId = createRes.body.data.id;

      const res = await request(app)
        .get(`/api/trips/${tripId}/lists/${listId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(listId);
      expect(res.body.data.totalCount).toBe(0);
    });

    it('returns 404 for non-existent list', async () => {
      const res = await request(app)
        .get(`/api/trips/${tripId}/lists/99999`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/trips/:tripId/lists/:listId', () => {
    it('updates name, showSections, displayWeightUnit and bumps updatedAt', async () => {
      const createRes = await createTestList(authCookie, tripId);
      const listId = createRes.body.data.id;
      const originalUpdatedAt = createRes.body.data.updatedAt;

      // Small delay to ensure updatedAt changes
      await new Promise((r) => setTimeout(r, 1100));

      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}`)
        .set('Cookie', authCookie)
        .send({ name: 'Updated Pack', showSections: false, displayWeightUnit: 'g' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Updated Pack');
      expect(res.body.data.showSections).toBe(false);
      expect(res.body.data.displayWeightUnit).toBe('g');
      expect(res.body.data.updatedAt).toBeGreaterThan(originalUpdatedAt);
    });
  });

  describe('DELETE /api/trips/:tripId/lists/:listId', () => {
    it('deletes list and cascades to sections and list_items', async () => {
      const createRes = await createTestList(authCookie, tripId);
      const listId = createRes.body.data.id;

      // Add a section
      await request(app)
        .post(`/api/trips/${tripId}/lists/${listId}/sections`)
        .set('Cookie', authCookie)
        .send({ name: 'Clothing' });

      const res = await request(app)
        .delete(`/api/trips/${tripId}/lists/${listId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);

      // Verify cascade
      const sections = db.select().from(listSections).where(eq(listSections.listId, listId)).all();
      expect(sections).toHaveLength(0);
    });
  });

  describe('PUT /api/trips/:tripId/lists/reorder', () => {
    it('updates sortOrder for all lists', async () => {
      const r1 = await createTestList(authCookie, tripId, 'A');
      const r2 = await createTestList(authCookie, tripId, 'B');
      const r3 = await createTestList(authCookie, tripId, 'C');

      const id1 = r1.body.data.id;
      const id2 = r2.body.data.id;
      const id3 = r3.body.data.id;

      // Reverse order
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/reorder`)
        .set('Cookie', authCookie)
        .send({ orderedIds: [id3, id2, id1] });

      expect(res.status).toBe(200);

      // Verify new order
      const listRes = await request(app)
        .get(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie);

      expect(listRes.body.data[0].id).toBe(id3);
      expect(listRes.body.data[1].id).toBe(id2);
      expect(listRes.body.data[2].id).toBe(id1);
    });

    it('rejects reorder with invalid list IDs', async () => {
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/reorder`)
        .set('Cookie', authCookie)
        .send({ orderedIds: [99999] });

      expect(res.status).toBe(400);
    });

    it('rejects partial reorder (missing lists)', async () => {
      const r1 = await createTestList(authCookie, tripId, 'A');
      const r2 = await createTestList(authCookie, tripId, 'B');
      await createTestList(authCookie, tripId, 'C');

      // Only send 2 of 3 lists
      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/reorder`)
        .set('Cookie', authCookie)
        .send({ orderedIds: [r2.body.data.id, r1.body.data.id] });

      expect(res.status).toBe(400);
    });

    it('rejects reorder with duplicate IDs', async () => {
      const r1 = await createTestList(authCookie, tripId, 'A');
      await createTestList(authCookie, tripId, 'B');

      const res = await request(app)
        .put(`/api/trips/${tripId}/lists/reorder`)
        .set('Cookie', authCookie)
        .send({ orderedIds: [r1.body.data.id, r1.body.data.id] });

      expect(res.status).toBe(400);
    });
  });
});
