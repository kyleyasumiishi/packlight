import 'express-async-errors';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth.js';
import { tripsRouter } from './routes/trips.js';
import { listsRouter } from './routes/lists.js';
import { sectionsRouter } from './routes/sections.js';
import { itemsRouter } from './routes/items.js';
import { listItemsRouter } from './routes/listItems.js';
import { shareRouter } from './routes/share.js';
import { apiKeysRouter } from './routes/apiKeys.js';
import { exportRouter } from './routes/export.js';
import { mcpRouter } from './routes/mcp.js';
import { errorHandler } from './middleware/errorHandler.js';
import { globalLimiter, authLimiter, forgotPasswordLimiter } from './middleware/rateLimiter.js';

const app = express();

// Trust proxy in production (Fly.io reverse proxy sets X-Forwarded-For)
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://geocoding-api.open-meteo.com'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
}));

// Rate limiting
app.use(globalLimiter);

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Auth routes (with targeted rate limiters)
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', forgotPasswordLimiter);
app.use('/api/auth/reset-password', authLimiter);
app.use('/api/auth', authRouter);

// Trip routes
app.use('/api/trips', tripsRouter);

// List routes (nested under trips)
app.use('/api/trips/:tripId/lists', listsRouter);

// Section routes (nested under lists)
app.use('/api/trips/:tripId/lists/:listId/sections', sectionsRouter);

// List item routes (nested under lists)
app.use('/api/trips/:tripId/lists/:listId/list-items', listItemsRouter);

// Item routes
app.use('/api/items', itemsRouter);

// API key routes
app.use('/api/keys', apiKeysRouter);

// Export routes
app.use('/api/export', exportRouter);

// MCP routes (API key auth, not cookie auth)
app.use('/mcp', mcpRouter);

// Public share routes (no auth)
app.use('/api/share', shareRouter);

// Production: serve client SPA
if (process.env.NODE_ENV === 'production') {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.join(__dirname, '../../client/dist');

  app.use(express.static(clientDist));

  // SPA catch-all: any non-API GET returns index.html
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// 404 handler for unknown API routes (dev/test only — production uses SPA catch-all)
if (process.env.NODE_ENV !== 'production') {
  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
}

// Global error handler (must be last)
app.use(errorHandler);

export { app };
