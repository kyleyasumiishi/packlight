import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createItemSchema, updateItemSchema } from '../validators/itemSchemas.js';
import {
  getItems,
  createItem,
  getItem,
  getItemTripHistory,
  updateItem,
  deleteItem,
  searchItems,
  getCategories,
} from '../services/items.js';

const router = Router();

// All item routes require auth
router.use(requireAuth);

// GET /api/items/search?q= — lightweight search for AddItemDropdown
router.get('/search', async (req, res) => {
  const query = (req.query.q as string) || '';
  if (!query.trim()) {
    res.json({ data: [] });
    return;
  }
  const results = await searchItems(req.userId!, query.trim());
  res.json({ data: results });
});

// GET /api/items/categories — distinct categories for autocomplete
router.get('/categories', async (req, res) => {
  const categories = await getCategories(req.userId!);
  res.json({ data: categories });
});

// GET /api/items
router.get('/', async (req, res) => {
  const search = req.query.search as string | undefined;
  const category = req.query.category as string | undefined;
  const sortBy = req.query.sortBy as string | undefined;
  const results = await getItems(req.userId!, { search, category, sortBy });
  res.json({ data: results });
});

// POST /api/items
router.post('/', validateRequest(createItemSchema), async (req, res) => {
  const item = await createItem(req.userId!, req.body);
  res.status(201).json({ data: item });
});

// GET /api/items/:id
router.get('/:id', async (req, res) => {
  const itemId = parseInt(req.params.id, 10);
  if (isNaN(itemId)) {
    res.status(400).json({ error: 'Invalid item ID' });
    return;
  }

  const item = await getItem(req.userId!, itemId);
  if (!item) {
    res.status(404).json({ error: 'Item not found' });
    return;
  }

  // Include trip history
  const tripHistory = await getItemTripHistory(req.userId!, itemId);

  res.json({ data: { ...item, tripHistory } });
});

// PUT /api/items/:id
router.put('/:id', validateRequest(updateItemSchema), async (req, res) => {
  const itemId = parseInt(req.params.id, 10);
  if (isNaN(itemId)) {
    res.status(400).json({ error: 'Invalid item ID' });
    return;
  }

  const item = await updateItem(req.userId!, itemId, req.body);
  if (!item) {
    res.status(404).json({ error: 'Item not found' });
    return;
  }

  res.json({ data: item });
});

// DELETE /api/items/:id
router.delete('/:id', async (req, res) => {
  const itemId = parseInt(req.params.id, 10);
  if (isNaN(itemId)) {
    res.status(400).json({ error: 'Invalid item ID' });
    return;
  }

  const deleted = await deleteItem(req.userId!, itemId);
  if (!deleted) {
    res.status(404).json({ error: 'Item not found' });
    return;
  }

  res.json({ data: { message: 'Item deleted' } });
});

export { router as itemsRouter };
