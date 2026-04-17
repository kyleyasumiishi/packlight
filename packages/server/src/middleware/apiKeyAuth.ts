import type { Request, Response, NextFunction } from 'express';
import { verifyApiKey } from '../services/apiKeys.js';

/**
 * Middleware that authenticates via API key.
 * Supports two methods (same pattern as MediaShelf):
 *   1. Authorization: Bearer plk_xxx (header)
 *   2. ?key=plk_xxx (query param)
 */
export async function requireApiKey(req: Request, res: Response, next: NextFunction): Promise<void> {
  const rawKey = extractApiKey(req);

  if (!rawKey) {
    res.status(401).json({ error: 'API key required' });
    return;
  }

  const userId = await verifyApiKey(rawKey);
  if (!userId) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  req.userId = userId;
  next();
}

function extractApiKey(req: Request): string | null {
  // Try Authorization header first
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const key = authHeader.slice(7).trim();
    if (key.startsWith('plk_')) return key;
  }

  // Fall back to query param
  const queryKey = req.query.key as string | undefined;
  if (queryKey?.startsWith('plk_')) return queryKey;

  return null;
}
