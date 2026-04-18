import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createTripSchema, updateTripSchema } from '../validators/tripSchemas.js';
import {
  getTrips,
  createTrip,
  getTrip,
  updateTrip,
  deleteTrip,
  copyTrip,
  toggleFavorite,
  generateShareToken,
  revokeShareToken,
} from '../services/trips.js';

const router = Router();

// All trip routes require auth
router.use(requireAuth);

// GET /api/trips
router.get('/', async (req, res) => {
  const trips = await getTrips(req.userId!);
  res.json({ data: trips });
});

// POST /api/trips
router.post('/', validateRequest(createTripSchema), async (req, res) => {
  const trip = await createTrip(req.userId!, req.body);
  res.status(201).json({ data: trip });
});

// GET /api/trips/:id
router.get('/:id', async (req, res) => {
  const tripId = parseInt(req.params.id, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const trip = await getTrip(req.userId!, tripId);
  if (!trip) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.json({ data: trip });
});

// PUT /api/trips/:id
router.put('/:id', validateRequest(updateTripSchema), async (req, res) => {
  const tripId = parseInt(req.params.id, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const trip = await updateTrip(req.userId!, tripId, req.body);
  if (!trip) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.json({ data: trip });
});

// DELETE /api/trips/:id
router.delete('/:id', async (req, res) => {
  const tripId = parseInt(req.params.id, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const deleted = await deleteTrip(req.userId!, tripId);
  if (!deleted) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.json({ data: { message: 'Trip deleted' } });
});

// POST /api/trips/:id/copy
router.post('/:id/copy', async (req, res) => {
  const tripId = parseInt(req.params.id, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const trip = await copyTrip(req.userId!, tripId);
  if (!trip) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.status(201).json({ data: trip });
});

// PUT /api/trips/:id/favorite
router.put('/:id/favorite', async (req, res) => {
  const tripId = parseInt(req.params.id, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const trip = await toggleFavorite(req.userId!, tripId);
  if (!trip) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.json({ data: trip });
});

// POST /api/trips/:id/share
router.post('/:id/share', async (req, res) => {
  const tripId = parseInt(req.params.id, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const token = await generateShareToken(req.userId!, tripId);
  if (!token) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.json({ data: { shareToken: token } });
});

// DELETE /api/trips/:id/share
router.delete('/:id/share', async (req, res) => {
  const tripId = parseInt(req.params.id, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const revoked = await revokeShareToken(req.userId!, tripId);
  if (!revoked) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  res.json({ data: { message: 'Share link revoked' } });
});

export { router as tripsRouter };
