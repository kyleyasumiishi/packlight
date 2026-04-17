import type { Request, Response, NextFunction } from 'express';
import { verifyToken, COOKIE_NAME } from '../services/auth.js';
import { verifyApiKey } from '../services/apiKeys.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  // Try JWT cookie first
  const token = req.cookies?.[COOKIE_NAME] as string | undefined;
  if (token) {
    try {
      const { userId } = verifyToken(token);
      req.userId = userId;
      next();
      return;
    } catch {
      // Cookie invalid — fall through to API key check
    }
  }

  // Fall back to API key (Bearer header or ?key= query param)
  const rawKey = extractApiKey(req);
  if (rawKey) {
    const userId = await verifyApiKey(rawKey);
    if (userId) {
      req.userId = userId;
      next();
      return;
    }
  }

  res.status(401).json({ error: 'Unauthorized' });
}

function extractApiKey(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const key = authHeader.slice(7).trim();
    if (key.startsWith('plk_')) return key;
  }

  const queryKey = req.query.key as string | undefined;
  if (queryKey?.startsWith('plk_')) return queryKey;

  return null;
}
