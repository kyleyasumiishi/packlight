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
  // Clear all tables between tests for isolation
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

describe('Auth routes', () => {
  const testUser = {
    username: 'testuser',
    email: 'test@example.com',
    password: 'password123',
  };

  // POST /api/auth/register
  describe('POST /api/auth/register', () => {
    it('creates user and returns 201', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser);

      expect(res.status).toBe(201);
      expect(res.body.data.user.username).toBe('testuser');
      expect(res.body.data.user.email).toBe('test@example.com');
      expect(res.body.data.user.id).toBeDefined();
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('returns 409 for duplicate username', async () => {
      await request(app).post('/api/auth/register').send(testUser);

      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, email: 'other@example.com' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Username already exists');
    });

    it('returns 409 for duplicate email', async () => {
      await request(app).post('/api/auth/register').send(testUser);

      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, username: 'otheruser' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Email already exists');
    });

    it('returns 400 for invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, email: 'not-an-email' });

      expect(res.status).toBe(400);
    });

    it('returns 400 for short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, password: 'short' });

      expect(res.status).toBe(400);
    });

    it('registration succeeds even without RESEND_API_KEY', async () => {
      // RESEND_API_KEY is not set in the test env, so the welcome email
      // is skipped. Registration must still succeed.
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser);

      expect(res.status).toBe(201);
      expect(res.body.data.user.username).toBe('testuser');
    });
  });

  // POST /api/auth/login
  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials and sets cookie', async () => {
      await request(app).post('/api/auth/register').send(testUser);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: testUser.username, password: testUser.password });

      expect(res.status).toBe(200);
      expect(res.body.data.user.username).toBe('testuser');
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('returns 401 for wrong password', async () => {
      await request(app).post('/api/auth/register').send(testUser);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: testUser.username, password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });

    it('returns 401 for non-existent user', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'noone', password: 'password123' });

      expect(res.status).toBe(401);
    });
  });

  // GET /api/auth/me
  describe('GET /api/auth/me', () => {
    it('returns user with valid cookie', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(testUser);
      const cookies = registerRes.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.data.user.username).toBe('testuser');
    });

    it('returns 401 without cookie', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });

  // DELETE /api/auth/account
  describe('DELETE /api/auth/account', () => {
    it('deletes account and clears cookie', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(testUser);
      const cookies = registerRes.headers['set-cookie'] as unknown as string[];

      const res = await request(app)
        .delete('/api/auth/account')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Account deleted');

      // Verify user is actually deleted — me endpoint should return 401
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Cookie', cookies);
      expect(meRes.status).toBe(401);
    });

    it('deletes account even when user has trips', async () => {
      const registerRes = await request(app).post('/api/auth/register').send(testUser);
      const cookies = registerRes.headers['set-cookie'] as unknown as string[];

      // Create a trip so the FK constraint is exercised
      await request(app)
        .post('/api/trips')
        .set('Cookie', cookies)
        .send({ name: 'Test Trip' });

      const res = await request(app)
        .delete('/api/auth/account')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Account deleted');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).delete('/api/auth/account');
      expect(res.status).toBe(401);
    });
  });

  // POST /api/auth/logout
  describe('POST /api/auth/logout', () => {
    it('clears cookie', async () => {
      const res = await request(app).post('/api/auth/logout');

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Logged out');
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
    });
  });
});
