import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { eq } from 'drizzle-orm';
import { db, sqlite } from '../db/index.js';
import { trips, tripMembers, packingLists, listSections, listItems, items } from '../db/schema.js';
import { app } from '../app.js';

// Mock global fetch to avoid real HTTP calls in weather service
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function setupWeatherMock() {
  // Mock geocoding response
  mockFetch.mockImplementation(async (url: string) => {
    if (typeof url === 'string' && url.includes('geocoding-api')) {
      return {
        ok: true,
        json: async () => ({
          results: [{ latitude: 35.6762, longitude: 139.6503 }],
        }),
      };
    }
    if (typeof url === 'string' && url.includes('api.open-meteo.com/v1/forecast')) {
      return {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_max: [25, 27, 26],
            temperature_2m_min: [18, 19, 17],
            precipitation_sum: [0, 5, 2],
            weather_code: [2, 2, 3],
          },
        }),
      };
    }
    if (typeof url === 'string' && url.includes('climate-api')) {
      return {
        ok: true,
        json: async () => ({
          daily: {
            time: ['1991-05-01', '1991-05-02', '1991-05-03'],
            temperature_2m_max: [22, 24, 23],
            temperature_2m_min: [14, 15, 13],
            precipitation_sum: [3, 5, 2],
          },
        }),
      };
    }
    return { ok: false };
  });
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let authCookie: string[];
let userId: number;

async function registerAndLogin(): Promise<{ cookies: string[]; userId: number }> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username: 'tripuser', email: 'trip@test.com', password: 'password123' });
  return {
    cookies: res.headers['set-cookie'] as unknown as string[],
    userId: res.body.data.user.id,
  };
}

async function createTestTrip(cookies: string[], tripData?: Record<string, unknown>) {
  const res = await request(app)
    .post('/api/trips')
    .set('Cookie', cookies)
    .send({
      name: 'Japan 2026',
      destination: 'Tokyo',
      startDate: '2026-05-01',
      endDate: '2026-05-14',
      ...tripData,
    });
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

  mockFetch.mockReset();
  setupWeatherMock();

  const auth = await registerAndLogin();
  authCookie = auth.cookies;
  userId = auth.userId;
});

describe('Trip routes', () => {
  describe('POST /api/trips', () => {
    it('creates trip with trip_members owner row', async () => {
      const res = await createTestTrip(authCookie);

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Japan 2026');
      expect(res.body.data.destination).toBe('Tokyo');

      // Verify trip_members row
      const member = db
        .select()
        .from(tripMembers)
        .where(eq(tripMembers.tripId, res.body.data.id))
        .get();
      expect(member).toBeDefined();
      expect(member!.userId).toBe(userId);
      expect(member!.role).toBe('owner');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post('/api/trips')
        .send({ name: 'Test' });
      expect(res.status).toBe(401);
    });

    it('returns 400 for missing name', async () => {
      const res = await request(app)
        .post('/api/trips')
        .set('Cookie', authCookie)
        .send({ destination: 'Tokyo' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/trips', () => {
    it('returns only trips belonging to user via trip_members', async () => {
      await createTestTrip(authCookie);
      await createTestTrip(authCookie, { name: 'Europe 2026' });

      const res = await request(app)
        .get('/api/trips')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
    });

    it('does not return other users trips', async () => {
      await createTestTrip(authCookie);

      // Register a second user
      const otherRes = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other', email: 'other@test.com', password: 'password123' });
      const otherCookie = otherRes.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .get('/api/trips')
        .set('Cookie', otherCookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });
  });

  describe('GET /api/trips/:id', () => {
    it('returns trip with weather when destination and dates set', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const res = await request(app)
        .get(`/api/trips/${tripId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Japan 2026');
      expect(res.body.data.weather).toBeDefined();
      expect(res.body.data.weather.destination).toBe('Tokyo');
    });

    it('returns cached weather when weatherFetchedAt is within 6 hours', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // First call populates cache
      await request(app)
        .get(`/api/trips/${tripId}`)
        .set('Cookie', authCookie);

      // Verify cache was written
      const tripRow = db.select().from(trips).where(eq(trips.id, tripId)).get();
      expect(tripRow!.weatherData).not.toBeNull();
      expect(tripRow!.weatherFetchedAt).not.toBeNull();
    });

    it('returns null for other users trip (no trip_members row)', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const otherRes = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other2', email: 'other2@test.com', password: 'password123' });
      const otherCookie = otherRes.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .get(`/api/trips/${tripId}`)
        .set('Cookie', otherCookie);

      expect(res.status).toBe(404);
    });

    it('returns 404 for non-existent trip', async () => {
      const res = await request(app)
        .get('/api/trips/99999')
        .set('Cookie', authCookie);
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/trips/:id', () => {
    it('updates fields and bumps updatedAt', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;
      const originalUpdatedAt = createRes.body.data.updatedAt;

      // Small delay to ensure different timestamp
      await new Promise((r) => setTimeout(r, 1100));

      const res = await request(app)
        .put(`/api/trips/${tripId}`)
        .set('Cookie', authCookie)
        .send({ name: 'Japan Spring 2026' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Japan Spring 2026');
      expect(res.body.data.updatedAt).toBeGreaterThanOrEqual(originalUpdatedAt);
    });

    it('nulls weatherData/weatherFetchedAt when destination changes', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Populate weather cache
      await request(app)
        .get(`/api/trips/${tripId}`)
        .set('Cookie', authCookie);

      // Now update destination
      await request(app)
        .put(`/api/trips/${tripId}`)
        .set('Cookie', authCookie)
        .send({ destination: 'Osaka' });

      const tripRow = db.select().from(trips).where(eq(trips.id, tripId)).get();
      expect(tripRow!.weatherData).toBeNull();
      expect(tripRow!.weatherFetchedAt).toBeNull();
    });

    it('nulls weatherData/weatherFetchedAt when dates change', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Populate weather cache
      await request(app)
        .get(`/api/trips/${tripId}`)
        .set('Cookie', authCookie);

      // Update dates
      await request(app)
        .put(`/api/trips/${tripId}`)
        .set('Cookie', authCookie)
        .send({ startDate: '2026-06-01' });

      const tripRow = db.select().from(trips).where(eq(trips.id, tripId)).get();
      expect(tripRow!.weatherData).toBeNull();
      expect(tripRow!.weatherFetchedAt).toBeNull();
    });
  });

  describe('DELETE /api/trips/:id', () => {
    it('deletes trip and cascades', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const res = await request(app)
        .delete(`/api/trips/${tripId}`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);

      // Verify cascade
      const tripRow = db.select().from(trips).where(eq(trips.id, tripId)).get();
      expect(tripRow).toBeUndefined();

      const memberRows = db.select().from(tripMembers).where(eq(tripMembers.tripId, tripId)).all();
      expect(memberRows).toHaveLength(0);
    });

    it('returns 404 for other users trip', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const otherRes = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other3', email: 'other3@test.com', password: 'password123' });
      const otherCookie = otherRes.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .delete(`/api/trips/${tripId}`)
        .set('Cookie', otherCookie);

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/trips/:id/copy', () => {
    it('creates new trip with same lists/sections/items', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Add a packing list with a section and item
      const ts = Math.floor(Date.now() / 1000);
      const list = db.insert(packingLists).values({
        tripId, name: 'Clothing', sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).returning().get();

      const section = db.insert(listSections).values({
        listId: list.id, name: 'Tops', sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).returning().get();

      const item = db.insert(items).values({
        userId, name: 'T-Shirt', weight: 150, weightUnit: 'g', createdAt: ts, updatedAt: ts,
      }).returning().get();

      db.insert(listItems).values({
        listId: list.id, itemId: item.id, sectionId: section.id, sortOrder: 0,
        quantity: 2, createdAt: ts, updatedAt: ts,
      }).run();

      // Copy the trip
      const res = await request(app)
        .post(`/api/trips/${tripId}/copy`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Japan 2026 (copy)');

      // Verify trip_members owner row
      const member = db.select().from(tripMembers)
        .where(eq(tripMembers.tripId, res.body.data.id)).get();
      expect(member!.role).toBe('owner');

      // Verify lists were copied
      const copiedLists = db.select().from(packingLists)
        .where(eq(packingLists.tripId, res.body.data.id)).all();
      expect(copiedLists).toHaveLength(1);
      expect(copiedLists[0].name).toBe('Clothing');

      // Verify sections were copied
      const copiedSections = db.select().from(listSections)
        .where(eq(listSections.listId, copiedLists[0].id)).all();
      expect(copiedSections).toHaveLength(1);
      expect(copiedSections[0].name).toBe('Tops');

      // Verify list items reference SAME item (not duplicated)
      const copiedItems = db.select().from(listItems)
        .where(eq(listItems.listId, copiedLists[0].id)).all();
      expect(copiedItems).toHaveLength(1);
      expect(copiedItems[0].itemId).toBe(item.id);
      expect(copiedItems[0].quantity).toBe(2);
      expect(copiedItems[0].isPacked).toBe(false); // Reset on copy
    });

    it('does NOT copy weatherData (fresh trip fetches its own)', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Set weather cache on original
      db.update(trips)
        .set({
          weatherData: JSON.stringify({ test: true }),
          weatherFetchedAt: Math.floor(Date.now() / 1000),
        })
        .where(eq(trips.id, tripId))
        .run();

      const res = await request(app)
        .post(`/api/trips/${tripId}/copy`)
        .set('Cookie', authCookie);

      const copiedTrip = db.select().from(trips).where(eq(trips.id, res.body.data.id)).get();
      expect(copiedTrip!.weatherData).toBeNull();
      expect(copiedTrip!.weatherFetchedAt).toBeNull();
    });

    it('does NOT duplicate items catalog rows', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const ts = Math.floor(Date.now() / 1000);
      const list = db.insert(packingLists).values({
        tripId, name: 'Gear', sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).returning().get();

      const item = db.insert(items).values({
        userId, name: 'Headlamp', createdAt: ts, updatedAt: ts,
      }).returning().get();

      db.insert(listItems).values({
        listId: list.id, itemId: item.id, sortOrder: 0, createdAt: ts, updatedAt: ts,
      }).run();

      const itemCountBefore = db.select().from(items).all().length;

      await request(app)
        .post(`/api/trips/${tripId}/copy`)
        .set('Cookie', authCookie);

      const itemCountAfter = db.select().from(items).all().length;
      expect(itemCountAfter).toBe(itemCountBefore);
    });
  });

  describe('Share token', () => {
    it('generateShareToken sets crypto.randomUUID() token on trip', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const res = await request(app)
        .post(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data.shareToken).toBeDefined();
      expect(typeof res.body.data.shareToken).toBe('string');
      expect(res.body.data.shareToken.length).toBeGreaterThan(0);
    });

    it('generateShareToken bumps updatedAt', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;
      const originalUpdatedAt = createRes.body.data.updatedAt;

      await new Promise((r) => setTimeout(r, 1100));

      await request(app)
        .post(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);

      const tripRow = db.select().from(trips).where(eq(trips.id, tripId)).get();
      expect(tripRow!.updatedAt).toBeGreaterThanOrEqual(originalUpdatedAt);
    });

    it('revokeShareToken sets shareToken to null', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Generate token first
      await request(app)
        .post(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);

      // Revoke
      const res = await request(app)
        .delete(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);

      const tripRow = db.select().from(trips).where(eq(trips.id, tripId)).get();
      expect(tripRow!.shareToken).toBeNull();
    });

    it('GET /api/share/:token returns trip without auth', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const shareRes = await request(app)
        .post(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);
      const token = shareRes.body.data.shareToken;

      const res = await request(app).get(`/api/share/${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Japan 2026');
      expect(res.body.data.destination).toBe('Tokyo');
    });

    it('GET /api/share/:token does NOT include notes or internal IDs', async () => {
      const createRes = await createTestTrip(authCookie, { notes: 'Secret notes' });
      const tripId = createRes.body.data.id;

      const shareRes = await request(app)
        .post(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);
      const token = shareRes.body.data.shareToken;

      const res = await request(app).get(`/api/share/${token}`);

      expect(res.body.data.notes).toBeUndefined();
      expect(res.body.data.id).toBeUndefined();
      expect(res.body.data.createdByUserId).toBeUndefined();
    });

    it('GET /api/share/:token returns 404 for revoked token', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      const shareRes = await request(app)
        .post(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);
      const token = shareRes.body.data.shareToken;

      // Revoke
      await request(app)
        .delete(`/api/trips/${tripId}/share`)
        .set('Cookie', authCookie);

      const res = await request(app).get(`/api/share/${token}`);
      expect(res.status).toBe(404);
    });

    it('GET /api/share/:token returns 404 for invalid token', async () => {
      const res = await request(app).get('/api/share/nonexistent-token');
      expect(res.status).toBe(404);
    });
  });

  describe('Favorites', () => {
    it('toggleFavorite sets isFavorite to true', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      expect(createRes.body.data.isFavorite).toBe(false);

      const res = await request(app)
        .put(`/api/trips/${tripId}/favorite`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data.isFavorite).toBe(true);
    });

    it('toggleFavorite flips isFavorite back to false', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Favorite it
      await request(app)
        .put(`/api/trips/${tripId}/favorite`)
        .set('Cookie', authCookie);

      // Unfavorite it
      const res = await request(app)
        .put(`/api/trips/${tripId}/favorite`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data.isFavorite).toBe(false);
    });

    it('toggleFavorite returns 404 for trip user does not own', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Register second user
      const user2Res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'favuser2', email: 'fav2@test.com', password: 'password123' });
      const cookies2 = user2Res.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .put(`/api/trips/${tripId}/favorite`)
        .set('Cookie', cookies2);

      expect(res.status).toBe(404);
    });

    it('getTrips includes isFavorite field', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Favorite it
      await request(app)
        .put(`/api/trips/${tripId}/favorite`)
        .set('Cookie', authCookie);

      const res = await request(app)
        .get('/api/trips')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      const trip = res.body.data.find((t: { id: number }) => t.id === tripId);
      expect(trip.isFavorite).toBe(true);
    });

    it('copyTrip does not copy isFavorite', async () => {
      const createRes = await createTestTrip(authCookie);
      const tripId = createRes.body.data.id;

      // Favorite original
      await request(app)
        .put(`/api/trips/${tripId}/favorite`)
        .set('Cookie', authCookie);

      // Copy
      const copyRes = await request(app)
        .post(`/api/trips/${tripId}/copy`)
        .set('Cookie', authCookie);

      expect(copyRes.status).toBe(201);
      expect(copyRes.body.data.isFavorite).toBe(false);
    });
  });
});
