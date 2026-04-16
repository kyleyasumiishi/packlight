import { Router } from 'express';
import { getSharedTrip } from '../services/trips.js';

const router = Router();

// GET /api/share/:token — public, no auth required
router.get('/:token', async (req, res) => {
  const { token } = req.params;

  const trip = await getSharedTrip(token);
  if (!trip) {
    res.status(404).json({ error: 'Shared trip not found' });
    return;
  }

  res.json({ data: trip });
});

export { router as shareRouter };
