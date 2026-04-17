import { Router, type Request } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createListSchema, updateListSchema, reorderListsSchema } from '../validators/listSchemas.js';
import { getLists, createList, getList, updateList, deleteList, reorderLists } from '../services/lists.js';

const router = Router({ mergeParams: true });

type MergedParams = Record<string, string>;

// All list routes require auth
router.use(requireAuth);

// GET /api/trips/:tripId/lists
router.get('/', async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const lists = await getLists(req.userId!, tripId);
  res.json({ data: lists });
});

// POST /api/trips/:tripId/lists
router.post('/', validateRequest(createListSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const list = await createList(req.userId!, tripId, req.body);
  if (!list) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.status(201).json({ data: list });
});

// PUT /api/trips/:tripId/lists/reorder
router.put('/reorder', validateRequest(reorderListsSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const success = await reorderLists(req.userId!, tripId, req.body.orderedIds);
  if (!success) {
    res.status(400).json({ error: 'Reorder failed — invalid list IDs' });
    return;
  }

  res.json({ data: { message: 'Lists reordered' } });
});

// GET /api/trips/:tripId/lists/:listId
router.get('/:listId', async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt(req.params.listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const list = await getList(req.userId!, tripId, listId);
  if (!list) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  res.json({ data: list });
});

// PUT /api/trips/:tripId/lists/:listId
router.put('/:listId', validateRequest(updateListSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt(req.params.listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const list = await updateList(req.userId!, tripId, listId, req.body);
  if (!list) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  res.json({ data: list });
});

// DELETE /api/trips/:tripId/lists/:listId
router.delete('/:listId', async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt(req.params.listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const deleted = await deleteList(req.userId!, tripId, listId);
  if (!deleted) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  res.json({ data: { message: 'List deleted' } });
});

export { router as listsRouter };
