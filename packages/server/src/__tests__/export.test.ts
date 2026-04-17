import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db, sqlite } from '../db/index.js';
import { app } from '../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let authCookie: string[];

async function registerAndLogin(
  username = 'exportuser',
  email = 'export@test.com',
): Promise<string[]> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, email, password: 'password123' });
  return res.headers['set-cookie'] as unknown as string[];
}

/** Create a full trip with lists, sections, and items for testing exports */
async function seedTripData(cookies: string[]) {
  // Create items
  const item1Res = await request(app)
    .post('/api/items')
    .set('Cookie', cookies)
    .send({ name: 'T-Shirt', weight: 150, weightUnit: 'g', category: 'Clothing' });
  const item1Id = item1Res.body.data.id;

  const item2Res = await request(app)
    .post('/api/items')
    .set('Cookie', cookies)
    .send({ name: 'Laptop', weight: 3.0, weightUnit: 'lb', category: 'Electronics' });
  const item2Id = item2Res.body.data.id;

  const item3Res = await request(app)
    .post('/api/items')
    .set('Cookie', cookies)
    .send({ name: 'Toothbrush' }); // No weight
  const item3Id = item3Res.body.data.id;

  // Create trip
  const tripRes = await request(app)
    .post('/api/trips')
    .set('Cookie', cookies)
    .send({ name: 'Japan Trip', destination: 'Tokyo' });
  const tripId = tripRes.body.data.id;

  // Create list
  const listRes = await request(app)
    .post(`/api/trips/${tripId}/lists`)
    .set('Cookie', cookies)
    .send({ name: 'Main Pack' });
  const listId = listRes.body.data.id;

  // Create section
  const sectionRes = await request(app)
    .post(`/api/trips/${tripId}/lists/${listId}/sections`)
    .set('Cookie', cookies)
    .send({ name: 'Clothing' });
  const sectionId = sectionRes.body.data.id;

  // Add items to list
  await request(app)
    .post(`/api/trips/${tripId}/lists/${listId}/list-items`)
    .set('Cookie', cookies)
    .send({ itemId: item1Id, sectionId });

  await request(app)
    .post(`/api/trips/${tripId}/lists/${listId}/list-items`)
    .set('Cookie', cookies)
    .send({ itemId: item2Id, sectionId: null }); // Uncategorized

  await request(app)
    .post(`/api/trips/${tripId}/lists/${listId}/list-items`)
    .set('Cookie', cookies)
    .send({ itemId: item3Id, sectionId: null }); // No weight item

  // Add same item again (duplicate instance in different section)
  await request(app)
    .post(`/api/trips/${tripId}/lists/${listId}/list-items`)
    .set('Cookie', cookies)
    .send({ itemId: item1Id, sectionId: null });

  return { tripId, listId, sectionId, item1Id, item2Id, item3Id };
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

  authCookie = await registerAndLogin();
});

describe('Export routes', () => {
  describe('GET /api/export/list/:listId', () => {
    it('returns correct CSV headers', async () => {
      const { listId } = await seedTripData(authCookie);

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(res.headers['content-disposition']).toContain('.csv');

      const lines = res.text.split('\n');
      expect(lines[0]).toBe('List Name,Section,Item Name,Category,Weight,Weight Unit,Quantity,Packed,Notes');
    });

    it('handles item with no weight (empty string, not "null")', async () => {
      const { listId } = await seedTripData(authCookie);

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', authCookie);

      const lines = res.text.split('\n');
      // Find the Toothbrush row (no weight)
      const toothbrushLine = lines.find((l) => l.includes('Toothbrush'));
      expect(toothbrushLine).toBeDefined();
      // Weight and Weight Unit columns should be empty, not "null" or "undefined"
      expect(toothbrushLine).not.toContain('null');
      expect(toothbrushLine).not.toContain('undefined');
    });

    it('includes all sections and uncategorized items', async () => {
      const { listId } = await seedTripData(authCookie);

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', authCookie);

      const lines = res.text.split('\n');
      // Header + 4 data rows (T-Shirt in Clothing, Laptop in Uncategorized, Toothbrush in Uncategorized, T-Shirt in Uncategorized)
      expect(lines.length).toBe(5);

      const clothingRows = lines.filter((l) => l.includes('Clothing') && !l.startsWith('List'));
      expect(clothingRows.length).toBeGreaterThan(0);

      const uncatRows = lines.filter((l) => l.includes('Uncategorized'));
      expect(uncatRows.length).toBeGreaterThan(0);
    });

    it('preserves duplicate item instances as separate rows', async () => {
      const { listId } = await seedTripData(authCookie);

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', authCookie);

      const lines = res.text.split('\n');
      // T-Shirt should appear twice (once in Clothing section, once in Uncategorized)
      const tshirtRows = lines.filter((l) => l.includes('T-Shirt'));
      expect(tshirtRows.length).toBe(2);
    });

    it('orders section items before uncategorized items in CSV', async () => {
      const { listId } = await seedTripData(authCookie);

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', authCookie);

      const lines = res.text.split('\n');
      // Find first Clothing section row and first Uncategorized row
      const firstClothingIdx = lines.findIndex((l) => l.includes(',Clothing,') && !l.startsWith('List'));
      const firstUncatIdx = lines.findIndex((l) => l.includes('Uncategorized'));

      expect(firstClothingIdx).toBeGreaterThan(0); // after header
      expect(firstUncatIdx).toBeGreaterThan(firstClothingIdx); // uncategorized after sections
    });

    it('escapes CSV fields containing commas and quotes', async () => {
      // Create item with comma and quotes in name
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Shirt, "XL"', category: 'Clothing' });

      const itemsRes = await request(app)
        .get('/api/items')
        .set('Cookie', authCookie);
      const commaItem = itemsRes.body.data.find((i: { name: string }) => i.name === 'Shirt, "XL"');

      const tripRes = await request(app)
        .post('/api/trips')
        .set('Cookie', authCookie)
        .send({ name: 'Test Trip' });
      const tripId = tripRes.body.data.id;

      const listRes = await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie)
        .send({ name: 'Test List' });
      const listId = listRes.body.data.id;

      await request(app)
        .post(`/api/trips/${tripId}/lists/${listId}/list-items`)
        .set('Cookie', authCookie)
        .send({ itemId: commaItem.id });

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', authCookie);

      // The item name with comma and quotes should be properly escaped
      expect(res.text).toContain('"Shirt, ""XL"""');
    });

    it('returns valid JSON for list export', async () => {
      const { listId } = await seedTripData(authCookie);

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=json`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/json');

      const data = JSON.parse(res.text);
      expect(data.name).toBe('Main Pack');
      expect(data.sections).toBeDefined();
      expect(Array.isArray(data.sections)).toBe(true);

      // Last section should be Uncategorized
      const lastSection = data.sections[data.sections.length - 1];
      expect(lastSection.name).toBe('Uncategorized');

      // Clothing section should have T-Shirt
      const clothingSection = data.sections.find((s: { name: string }) => s.name === 'Clothing');
      expect(clothingSection).toBeDefined();
      expect(clothingSection.items.length).toBeGreaterThan(0);
      expect(clothingSection.items[0].name).toBe('T-Shirt');
    });

    it('includes quantity column with correct values', async () => {
      const { tripId, listId } = await seedTripData(authCookie);

      // Get list items to find one to update quantity
      const itemsRes = await request(app)
        .get(`/api/trips/${tripId}/lists/${listId}/list-items`)
        .set('Cookie', authCookie);

      const firstItem = itemsRes.body.data[0];

      // Update quantity to 3
      await request(app)
        .put(`/api/trips/${tripId}/lists/${listId}/list-items/${firstItem.id}`)
        .set('Cookie', authCookie)
        .send({ quantity: 3 });

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', authCookie);

      // CSV should contain a row with quantity 3
      expect(res.text).toContain(',3,');
    });
  });

  describe('GET /api/export/trip/:tripId', () => {
    it('includes all lists in CSV', async () => {
      const { tripId } = await seedTripData(authCookie);

      // Create a second list
      await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie)
        .send({ name: 'Day Pack' });

      const res = await request(app)
        .get(`/api/export/trip/${tripId}?format=csv`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('.csv');

      const lines = res.text.split('\n');
      // Header should have Trip Name prepended
      expect(lines[0]).toContain('Trip Name');
      expect(lines[0]).toContain('List Name');
    });

    it('returns trip JSON with nested structure', async () => {
      const { tripId } = await seedTripData(authCookie);

      const res = await request(app)
        .get(`/api/export/trip/${tripId}?format=json`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/json');
      expect(res.headers['content-disposition']).toContain('.json');

      const data = JSON.parse(res.text);
      expect(data.name).toBe('Japan Trip');
      expect(data.lists).toHaveLength(1);
      expect(data.lists[0].name).toBe('Main Pack');
      expect(data.lists[0].sections).toBeDefined();
    });
  });

  describe('GET /api/export/items', () => {
    it('returns all items with correct CSV headers', async () => {
      await seedTripData(authCookie);

      const res = await request(app)
        .get('/api/export/items?format=csv')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');

      const lines = res.text.split('\n');
      expect(lines[0]).toBe('Name,Description,Category,Weight,Weight Unit,Photo URL,Notes,Times Used');
      // 3 items + header
      expect(lines.length).toBe(4);
    });

    it('includes Times Used count per item (COUNT DISTINCT trips)', async () => {
      await seedTripData(authCookie);

      const res = await request(app)
        .get('/api/export/items?format=csv')
        .set('Cookie', authCookie);

      const lines = res.text.split('\n');
      // T-Shirt is used in 1 trip (appears twice but same trip)
      const tshirtLine = lines.find((l) => l.includes('T-Shirt'));
      expect(tshirtLine).toBeDefined();
      // Last field should be 1 (one trip)
      expect(tshirtLine!.endsWith(',1')).toBe(true);
    });

    it('handles item with no weight (empty string)', async () => {
      await seedTripData(authCookie);

      const res = await request(app)
        .get('/api/export/items?format=csv')
        .set('Cookie', authCookie);

      const lines = res.text.split('\n');
      const toothbrushLine = lines.find((l) => l.includes('Toothbrush'));
      expect(toothbrushLine).toBeDefined();
      expect(toothbrushLine).not.toContain('null');
      expect(toothbrushLine).not.toContain('undefined');
    });

    it('includes tripCount field in JSON export', async () => {
      await seedTripData(authCookie);

      const res = await request(app)
        .get('/api/export/items?format=json')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      const data = JSON.parse(res.text);
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(3);

      const tshirt = data.find((i: { name: string }) => i.name === 'T-Shirt');
      expect(tshirt.tripCount).toBe(1);
    });

    it('returns JSON with nested list structure', async () => {
      await seedTripData(authCookie);

      const res = await request(app)
        .get('/api/export/items?format=json')
        .set('Cookie', authCookie);

      const data = JSON.parse(res.text);
      const laptop = data.find((i: { name: string }) => i.name === 'Laptop');
      expect(laptop.weight).toBe(3.0);
      expect(laptop.weightUnit).toBe('lb');
      expect(laptop.category).toBe('Electronics');
    });
  });

  describe('GET /api/export/trips (all trips)', () => {
    it('returns CSV with all trips combined', async () => {
      await seedTripData(authCookie);

      // Create a second trip with a list and item
      const item4Res = await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'Sunscreen', weight: 100, weightUnit: 'g' });

      const trip2Res = await request(app)
        .post('/api/trips')
        .set('Cookie', authCookie)
        .send({ name: 'Beach Trip' });
      const trip2Id = trip2Res.body.data.id;

      const list2Res = await request(app)
        .post(`/api/trips/${trip2Id}/lists`)
        .set('Cookie', authCookie)
        .send({ name: 'Beach Bag' });
      const list2Id = list2Res.body.data.id;

      await request(app)
        .post(`/api/trips/${trip2Id}/lists/${list2Id}/list-items`)
        .set('Cookie', authCookie)
        .send({ itemId: item4Res.body.data.id });

      const res = await request(app)
        .get('/api/export/trips?format=csv')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('packlight-all-trips.csv');

      // Should contain items from both trips
      expect(res.text).toContain('Japan Trip');
      expect(res.text).toContain('Beach Trip');
      expect(res.text).toContain('T-Shirt');
      expect(res.text).toContain('Sunscreen');
    });

    it('returns JSON array of all trips', async () => {
      await seedTripData(authCookie);

      const res = await request(app)
        .get('/api/export/trips?format=json')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      const data = JSON.parse(res.text);
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(1);
      expect(data[0].name).toBe('Japan Trip');
      expect(data[0].lists).toBeDefined();
    });

    it('returns empty CSV (header only) for user with no trips', async () => {
      const res = await request(app)
        .get('/api/export/trips?format=csv')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      const lines = res.text.split('\n');
      expect(lines.length).toBe(1);
      expect(lines[0]).toContain('Trip Name');
    });

    it('does not include other user trips', async () => {
      await seedTripData(authCookie);

      const otherCookies = await registerAndLogin('otheruser', 'other@test.com');

      const res = await request(app)
        .get('/api/export/trips?format=csv')
        .set('Cookie', otherCookies);

      expect(res.status).toBe(200);
      const lines = res.text.split('\n');
      expect(lines.length).toBe(1); // header only, no data
      expect(res.text).not.toContain('Japan Trip');
    });
  });

  describe('Edge cases', () => {
    it('trip CSV with no lists returns header only', async () => {
      const tripRes = await request(app)
        .post('/api/trips')
        .set('Cookie', authCookie)
        .send({ name: 'Empty Trip' });
      const tripId = tripRes.body.data.id;

      const res = await request(app)
        .get(`/api/export/trip/${tripId}?format=csv`)
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      const lines = res.text.split('\n');
      expect(lines.length).toBe(1); // header only
      expect(lines[0]).toContain('Trip Name');
    });

    it('items CSV with no items returns header only', async () => {
      const res = await request(app)
        .get('/api/export/items?format=csv')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      const lines = res.text.split('\n');
      expect(lines.length).toBe(1); // header only
      expect(lines[0]).toContain('Name');
    });

    it('items JSON with no items returns empty array', async () => {
      const res = await request(app)
        .get('/api/export/items?format=json')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      const data = JSON.parse(res.text);
      expect(data).toEqual([]);
    });

    it('trip JSON with empty lists returns lists with empty sections', async () => {
      const tripRes = await request(app)
        .post('/api/trips')
        .set('Cookie', authCookie)
        .send({ name: 'Sparse Trip' });
      const tripId = tripRes.body.data.id;

      await request(app)
        .post(`/api/trips/${tripId}/lists`)
        .set('Cookie', authCookie)
        .send({ name: 'Empty List' });

      const res = await request(app)
        .get(`/api/export/trip/${tripId}?format=json`)
        .set('Cookie', authCookie);

      const data = JSON.parse(res.text);
      expect(data.lists).toHaveLength(1);
      expect(data.lists[0].name).toBe('Empty List');
      // Should still have the Uncategorized section with no items
      expect(data.lists[0].sections).toBeDefined();
      const uncatSection = data.lists[0].sections.find((s: { name: string }) => s.name === 'Uncategorized');
      expect(uncatSection).toBeDefined();
      expect(uncatSection.items).toEqual([]);
    });

    it('does not return other user items in items export', async () => {
      // Create items for main user
      await request(app)
        .post('/api/items')
        .set('Cookie', authCookie)
        .send({ name: 'User1 Item' });

      // Create items for another user
      const otherCookies = await registerAndLogin('otheruser', 'other@test.com');
      await request(app)
        .post('/api/items')
        .set('Cookie', otherCookies)
        .send({ name: 'User2 Item' });

      // Export main user's items
      const res = await request(app)
        .get('/api/export/items?format=csv')
        .set('Cookie', authCookie);

      expect(res.text).toContain('User1 Item');
      expect(res.text).not.toContain('User2 Item');
    });
  });

  describe('Export authorization', () => {
    it('returns 403/404 for wrong user on trip export', async () => {
      const { tripId } = await seedTripData(authCookie);

      // Register another user
      const otherCookies = await registerAndLogin('otheruser', 'other@test.com');

      const res = await request(app)
        .get(`/api/export/trip/${tripId}?format=csv`)
        .set('Cookie', otherCookies);

      expect(res.status).toBe(404);
    });

    it('returns 403/404 for wrong user on list export', async () => {
      const { listId } = await seedTripData(authCookie);

      const otherCookies = await registerAndLogin('otheruser', 'other@test.com');

      const res = await request(app)
        .get(`/api/export/list/${listId}?format=csv`)
        .set('Cookie', otherCookies);

      expect(res.status).toBe(404);
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .get('/api/export/items?format=csv');

      expect(res.status).toBe(401);
    });
  });
});
