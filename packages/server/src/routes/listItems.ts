import { Router, type Request } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { addToListSchema, updateListItemSchema, reorderListItemsSchema } from '../validators/listItemSchemas.js';
import {
  getListItems,
  addToList,
  removeFromList,
  updateListItem,
  reorderListItems,
} from '../services/listItems.js';

const router = Router({ mergeParams: true });

type MergedParams = Record<string, string>;

// All list-item routes require auth
router.use(requireAuth);

// GET /api/trips/:tripId/lists/:listId/list-items
router.get('/', async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const listItemsData = await getListItems(req.userId!, tripId, listId);
  res.json({ data: listItemsData });
});

// POST /api/trips/:tripId/lists/:listId/list-items
router.post('/', validateRequest(addToListSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const listItem = await addToList(req.userId!, tripId, listId, req.body);
  if (!listItem) {
    res.status(404).json({ error: 'List or item not found' });
    return;
  }

  res.status(201).json({ data: listItem });
});

// PUT /api/trips/:tripId/lists/:listId/list-items/reorder
router.put('/reorder', validateRequest(reorderListItemsSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const success = await reorderListItems(req.userId!, tripId, listId, req.body.updates);
  if (!success) {
    res.status(400).json({ error: 'Reorder failed — invalid list item IDs' });
    return;
  }

  res.json({ data: { message: 'List items reordered' } });
});

// PUT /api/trips/:tripId/lists/:listId/list-items/:id
router.put('/:id', validateRequest(updateListItemSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  const id = parseInt(req.params.id, 10);
  if (isNaN(tripId) || isNaN(listId) || isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const listItem = await updateListItem(req.userId!, tripId, listId, id, req.body);
  if (!listItem) {
    res.status(404).json({ error: 'List item not found' });
    return;
  }

  res.json({ data: listItem });
});

// DELETE /api/trips/:tripId/lists/:listId/list-items/:id
router.delete('/:id', async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  const id = parseInt(req.params.id, 10);
  if (isNaN(tripId) || isNaN(listId) || isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const deleted = await removeFromList(req.userId!, tripId, listId, id);
  if (!deleted) {
    res.status(404).json({ error: 'List item not found' });
    return;
  }

  res.json({ data: { message: 'Item removed from list' } });
});

export { router as listItemsRouter };
