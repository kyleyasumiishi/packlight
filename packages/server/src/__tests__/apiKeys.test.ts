import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db, sqlite } from '../db/index.js';
import { app } from '../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

beforeAll(() => {
  migrate(db, { migrationsFolder: path.join(__dirname, '../db/migrations') });
});

beforeEach(() => {
  sqlite.exec('DELETE FROM password_reset_tokens');
  sqlite.exec('DELETE FROM api_keys');
  sqlite.exec('DELETE FROM list_items');
  sqlite.exec('DELETE FROM list_sections');
  sqlite.exec('DELETE FROM packing_lists');
  sqlite.exec('DELETE FROM trip_members');
  sqlite.exec('DELETE FROM trips');
  sqlite.exec('DELETE FROM items');
  sqlite.exec('DELETE FROM users');
});

/** Register a user and return auth cookies */
async function registerUser(username = 'testuser', email = 'test@example.com') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, email, password: 'password123' });
  return res.headers['set-cookie'] as unknown as string[];
}

describe('API Key routes', () => {
  describe('POST /api/keys', () => {
    it('creates an API key and returns raw key once', async () => {
      const cookies = await registerUser();

      const res = await request(app)
        .post('/api/keys')
        .set('Cookie', cookies)
        .send({ name: 'Test Key' });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Test Key');
      expect(res.body.data.keyPrefix).toBeDefined();
      expect(res.body.data.rawKey).toBeDefined();
      expect(res.body.data.rawKey).toMatch(/^plk_/);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.createdAt).toBeDefined();
    });

    it('enforces max 5 keys per user', async () => {
      const cookies = await registerUser();

      // Create 5 keys
      for (let i = 0; i < 5; i++) {
        const res = await request(app)
          .post('/api/keys')
          .set('Cookie', cookies)
          .send({ name: `Key ${i + 1}` });
        expect(res.status).toBe(201);
      }

      // 6th should fail
      const res = await request(app)
        .post('/api/keys')
        .set('Cookie', cookies)
        .send({ name: 'Key 6' });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Maximum');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post('/api/keys')
        .send({ name: 'Test Key' });

      expect(res.status).toBe(401);
    });

    it('returns 400 for empty name', async () => {
      const cookies = await registerUser();

      const res = await request(app)
        .post('/api/keys')
        .set('Cookie', cookies)
        .send({ name: '' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/keys', () => {
    it('lists user API keys without raw keys or hashes', async () => {
      const cookies = await registerUser();

      await request(app)
        .post('/api/keys')
        .set('Cookie', cookies)
        .send({ name: 'Key A' });

      await request(app)
        .post('/api/keys')
        .set('Cookie', cookies)
        .send({ name: 'Key B' });

      const res = await request(app)
        .get('/api/keys')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].name).toBeDefined();
      expect(res.body.data[0].keyPrefix).toBeDefined();
      // Raw key and hash should NOT be in list response
      expect(res.body.data[0].rawKey).toBeUndefined();
      expect(res.body.data[0].keyHash).toBeUndefined();
    });

    it('does not return other users keys', async () => {
      const cookies1 = await registerUser('user1', 'user1@example.com');
      const cookies2 = await registerUser('user2', 'user2@example.com');

      await request(app)
        .post('/api/keys')
        .set('Cookie', cookies1)
        .send({ name: 'User1 Key' });

      const res = await request(app)
        .get('/api/keys')
        .set('Cookie', cookies2);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });
  });

  describe('DELETE /api/keys/:id', () => {
    it('deletes an API key', async () => {
      const cookies = await registerUser();

      const createRes = await request(app)
        .post('/api/keys')
        .set('Cookie', cookies)
        .send({ name: 'To Delete' });

      const keyId = createRes.body.data.id;

      const res = await request(app)
        .delete(`/api/keys/${keyId}`)
        .set('Cookie', cookies);

      expect(res.status).toBe(200);

      // Verify it's gone
      const listRes = await request(app)
        .get('/api/keys')
        .set('Cookie', cookies);

      expect(listRes.body.data).toHaveLength(0);
    });

    it('returns 404 for non-existent key', async () => {
      const cookies = await registerUser();

      const res = await request(app)
        .delete('/api/keys/9999')
        .set('Cookie', cookies);

      expect(res.status).toBe(404);
    });

    it('cannot delete another users key', async () => {
      const cookies1 = await registerUser('user1', 'user1@example.com');
      const cookies2 = await registerUser('user2', 'user2@example.com');

      const createRes = await request(app)
        .post('/api/keys')
        .set('Cookie', cookies1)
        .send({ name: 'User1 Key' });

      const keyId = createRes.body.data.id;

      const res = await request(app)
        .delete(`/api/keys/${keyId}`)
        .set('Cookie', cookies2);

      expect(res.status).toBe(404);
    });
  });
});

describe('API Key auth middleware', () => {
  it('accepts valid API key via Authorization header on API routes', async () => {
    const cookies = await registerUser();

    const createRes = await request(app)
      .post('/api/keys')
      .set('Cookie', cookies)
      .send({ name: 'Auth Test' });

    const rawKey = createRes.body.data.rawKey;

    // API key should work on /api/items (requireAuth falls back to API key)
    const res = await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${rawKey}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('accepts valid API key via Authorization header on MCP routes', async () => {
    const cookies = await registerUser();

    const createRes = await request(app)
      .post('/api/keys')
      .set('Cookie', cookies)
      .send({ name: 'MCP Auth Test' });

    const rawKey = createRes.body.data.rawKey;

    // POST to MCP — should pass auth (MCP server handles the request)
    const res = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${rawKey}`)
      .set('Content-Type', 'application/json')
      .send({ jsonrpc: '2.0', method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } }, id: 1 });

    expect(res.status).not.toBe(401);
  });

  it('API key can access trips owned by that user', async () => {
    const cookies = await registerUser();

    // Create a trip with cookie auth
    await request(app)
      .post('/api/trips')
      .set('Cookie', cookies)
      .send({ name: 'Test Trip' });

    // Create API key
    const createRes = await request(app)
      .post('/api/keys')
      .set('Cookie', cookies)
      .send({ name: 'Trip Access Test' });

    const rawKey = createRes.body.data.rawKey;

    // Use API key to list trips
    const res = await request(app)
      .get('/api/trips')
      .set('Authorization', `Bearer ${rawKey}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Test Trip');
  });

  it('API key cannot access another users data', async () => {
    const cookies1 = await registerUser('user1', 'user1@example.com');
    const cookies2 = await registerUser('user2', 'user2@example.com');

    // User1 creates a trip
    await request(app)
      .post('/api/trips')
      .set('Cookie', cookies1)
      .send({ name: 'User1 Trip' });

    // User2 creates an API key
    const createRes = await request(app)
      .post('/api/keys')
      .set('Cookie', cookies2)
      .send({ name: 'User2 Key' });

    const rawKey = createRes.body.data.rawKey;

    // User2's API key should NOT see User1's trips
    const res = await request(app)
      .get('/api/trips')
      .set('Authorization', `Bearer ${rawKey}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  it('rejects invalid API key', async () => {
    const res = await request(app)
      .post('/mcp')
      .set('Authorization', 'Bearer plk_invalid_key_12345678')
      .send({});

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid API key');
  });

  it('rejects request without API key on MCP route', async () => {
    const res = await request(app)
      .post('/mcp')
      .send({});

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('API key required');
  });

  it('rejects non-plk_ Bearer token as API key', async () => {
    const res = await request(app)
      .get('/api/items')
      .set('Authorization', 'Bearer some_random_token');

    expect(res.status).toBe(401);
  });

  it('accepts valid API key via query param', async () => {
    const cookies = await registerUser();

    const createRes = await request(app)
      .post('/api/keys')
      .set('Cookie', cookies)
      .send({ name: 'Query Param Test' });

    const rawKey = createRes.body.data.rawKey;

    // POST to MCP with query param key — should pass auth
    const res = await request(app)
      .post(`/mcp?key=${rawKey}`)
      .set('Content-Type', 'application/json')
      .send({ jsonrpc: '2.0', method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } }, id: 1 });

    expect(res.status).not.toBe(401);
  });

  it('rejects deleted API key', async () => {
    const cookies = await registerUser();

    const createRes = await request(app)
      .post('/api/keys')
      .set('Cookie', cookies)
      .send({ name: 'To Delete' });

    const rawKey = createRes.body.data.rawKey;
    const keyId = createRes.body.data.id;

    // Delete the key
    await request(app)
      .delete(`/api/keys/${keyId}`)
      .set('Cookie', cookies);

    // Try to use deleted key on API route
    const res = await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${rawKey}`);

    expect(res.status).toBe(401);
  });

  it('prefers cookie auth over API key when both present', async () => {
    const cookies = await registerUser();

    const createRes = await request(app)
      .post('/api/keys')
      .set('Cookie', cookies)
      .send({ name: 'Both Auth Test' });

    const rawKey = createRes.body.data.rawKey;

    // Send both cookie and API key — should succeed (cookie takes priority)
    const res = await request(app)
      .get('/api/items')
      .set('Cookie', cookies)
      .set('Authorization', `Bearer ${rawKey}`);

    expect(res.status).toBe(200);
  });
});
