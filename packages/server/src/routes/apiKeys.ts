import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createApiKeySchema } from '../validators/apiKeySchemas.js';
import { createApiKey, listApiKeys, deleteApiKey } from '../services/apiKeys.js';

const router = Router();

// All API key management routes require auth
router.use(requireAuth);

// GET /api/keys — list user's API keys
router.get('/', async (req, res) => {
  const keys = await listApiKeys(req.userId!);
  res.json({ data: keys });
});

// POST /api/keys — create a new API key
router.post('/', validateRequest(createApiKeySchema), async (req, res) => {
  try {
    const { apiKey, rawKey } = await createApiKey(req.userId!, req.body.name);
    res.status(201).json({ data: { ...apiKey, rawKey } });
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('Maximum')) {
      res.status(400).json({ error: err.message });
      return;
    }
    throw err;
  }
});

// DELETE /api/keys/:id — delete an API key
router.delete('/:id', async (req, res) => {
  const keyId = parseInt(req.params.id, 10);
  if (isNaN(keyId)) {
    res.status(400).json({ error: 'Invalid key ID' });
    return;
  }

  const deleted = await deleteApiKey(req.userId!, keyId);
  if (!deleted) {
    res.status(404).json({ error: 'API key not found' });
    return;
  }

  res.json({ data: { message: 'API key deleted' } });
});

export { router as apiKeysRouter };
