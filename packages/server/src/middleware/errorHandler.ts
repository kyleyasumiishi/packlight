import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
  // Zod validation errors
  if (err instanceof ZodError) {
    res.status(400).json({ error: err.errors[0].message });
    return;
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  console.error('[ErrorHandler]', err.name, err.message);

  const statusCode = (err as Error & { statusCode?: number; status?: number }).statusCode
    ?? (err as Error & { status?: number }).status
    ?? 500;

  if (process.env.NODE_ENV === 'production') {
    res.status(statusCode).json({ error: 'Something went wrong' });
  } else {
    res.status(statusCode).json({ error: err.message, stack: err.stack });
  }
}
