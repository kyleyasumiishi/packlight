import { Router, type Request } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createSectionSchema, updateSectionSchema, reorderSectionsSchema } from '../validators/sectionSchemas.js';
import { getSections, createSection, updateSection, deleteSection, reorderSections } from '../services/sections.js';

const router = Router({ mergeParams: true });

type MergedParams = Record<string, string>;

// All section routes require auth
router.use(requireAuth);

// GET /api/trips/:tripId/lists/:listId/sections
router.get('/', async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const sections = await getSections(req.userId!, tripId, listId);
  res.json({ data: sections });
});

// POST /api/trips/:tripId/lists/:listId/sections
router.post('/', validateRequest(createSectionSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const section = await createSection(req.userId!, tripId, listId, req.body);
  if (!section) {
    res.status(404).json({ error: 'List not found' });
    return;
  }

  res.status(201).json({ data: section });
});

// PUT /api/trips/:tripId/lists/:listId/sections/reorder
router.put('/reorder', validateRequest(reorderSectionsSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  if (isNaN(tripId) || isNaN(listId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const success = await reorderSections(req.userId!, tripId, listId, req.body.orderedIds);
  if (!success) {
    res.status(400).json({ error: 'Reorder failed — invalid section IDs' });
    return;
  }

  res.json({ data: { message: 'Sections reordered' } });
});

// PUT /api/trips/:tripId/lists/:listId/sections/:sectionId
router.put('/:sectionId', validateRequest(updateSectionSchema), async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  const sectionId = parseInt(req.params.sectionId, 10);
  if (isNaN(tripId) || isNaN(listId) || isNaN(sectionId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const section = await updateSection(req.userId!, tripId, listId, sectionId, req.body);
  if (!section) {
    res.status(404).json({ error: 'Section not found' });
    return;
  }

  res.json({ data: section });
});

// DELETE /api/trips/:tripId/lists/:listId/sections/:sectionId
router.delete('/:sectionId', async (req: Request, res) => {
  const tripId = parseInt((req.params as MergedParams).tripId, 10);
  const listId = parseInt((req.params as MergedParams).listId, 10);
  const sectionId = parseInt(req.params.sectionId, 10);
  if (isNaN(tripId) || isNaN(listId) || isNaN(sectionId)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const deleted = await deleteSection(req.userId!, tripId, listId, sectionId);
  if (!deleted) {
    res.status(404).json({ error: 'Section not found' });
    return;
  }

  res.json({ data: { message: 'Section deleted' } });
});

export { router as sectionsRouter };
