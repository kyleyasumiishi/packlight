import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.js';

const DATABASE_URL = process.env.DATABASE_URL || './packlight.db';

// Safety: prevent tests from accidentally using the real database
if (process.env.NODE_ENV === 'test' && DATABASE_URL !== ':memory:') {
  throw new Error(
    `Tests must use DATABASE_URL=':memory:' but got '${DATABASE_URL}'. ` +
    'Set process.env.DATABASE_URL = ":memory:" before importing db.',
  );
}

// Ensure parent directory exists (needed for volume mounts on first deploy)
const dbDir = path.dirname(DATABASE_URL);
if (dbDir !== '.' && !fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const sqlite = new Database(DATABASE_URL);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });
export { sqlite };
