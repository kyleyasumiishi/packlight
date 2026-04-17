import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { eq, and } from 'drizzle-orm';
import type { ApiKey } from 'shared';
import { db } from '../db/index.js';
import { apiKeys } from '../db/schema.js';

const SALT_ROUNDS = 12;
const KEY_PREFIX = 'plk_';
const MAX_KEYS_PER_USER = 5;

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function toApiKey(row: typeof apiKeys.$inferSelect): ApiKey {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    createdAt: row.createdAt,
  };
}

/** Generate a new API key. Returns the raw key (shown once) + the stored record. */
export async function createApiKey(
  userId: number,
  name: string,
): Promise<{ apiKey: ApiKey; rawKey: string }> {
  // Enforce max 5 keys per user
  const existing = db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.userId, userId))
    .all();

  if (existing.length >= MAX_KEYS_PER_USER) {
    throw new Error(`Maximum of ${MAX_KEYS_PER_USER} API keys allowed per user`);
  }

  // Generate raw key: plk_ + 64 random hex chars (32 bytes)
  const rawKey = KEY_PREFIX + crypto.randomBytes(32).toString('hex');
  const keyPrefix = rawKey.slice(0, 12); // "plk_" + first 8 hex chars
  const keyHash = await bcrypt.hash(rawKey, SALT_ROUNDS);

  const row = db
    .insert(apiKeys)
    .values({
      userId,
      name,
      keyHash,
      keyPrefix,
      createdAt: now(),
    })
    .returning()
    .get();

  return { apiKey: toApiKey(row), rawKey };
}

/** List all API keys for a user (no raw keys or hashes). */
export async function listApiKeys(userId: number): Promise<ApiKey[]> {
  const rows = db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.userId, userId))
    .all();

  return rows.map(toApiKey);
}

/** Delete an API key by ID, only if it belongs to the user. */
export async function deleteApiKey(userId: number, keyId: number): Promise<boolean> {
  const existing = db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.id, keyId), eq(apiKeys.userId, userId)))
    .get();

  if (!existing) return false;

  db.delete(apiKeys).where(eq(apiKeys.id, keyId)).run();
  return true;
}

/**
 * Verify an API key and return the userId if valid.
 * Also updates lastUsedAt on successful verification.
 */
export async function verifyApiKey(rawKey: string): Promise<number | null> {
  if (!rawKey.startsWith(KEY_PREFIX)) return null;

  const keyPrefix = rawKey.slice(0, 12);

  // Find candidates by prefix to narrow bcrypt comparisons
  const candidates = db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.keyPrefix, keyPrefix))
    .all();

  for (const candidate of candidates) {
    const match = await bcrypt.compare(rawKey, candidate.keyHash);
    if (match) {
      // Update lastUsedAt
      db.update(apiKeys)
        .set({ lastUsedAt: now() })
        .where(eq(apiKeys.id, candidate.id))
        .run();

      return candidate.userId;
    }
  }

  return null;
}
