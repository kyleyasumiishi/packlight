import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  exportListAsCsv,
  exportListAsJson,
  exportTripAsCsv,
  exportTripAsJson,
  exportAllTripsAsCsv,
  exportAllTripsAsJson,
  exportItemsAsCsv,
  exportItemsAsJson,
} from '../services/export.js';

const router = Router();

// All export routes require auth
router.use(requireAuth);

/** Slugify a name for use in filenames */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
}

// GET /api/export/list/:listId?format=csv|json
router.get('/list/:listId', async (req, res) => {
  const listId = parseInt(req.params.listId, 10);
  if (isNaN(listId)) {
    res.status(400).json({ error: 'Invalid list ID' });
    return;
  }

  const format = (req.query.format as string) || 'csv';

  if (format === 'json') {
    const result = await exportListAsJson(req.userId!, listId);
    if (!result) {
      res.status(404).json({ error: 'List not found' });
      return;
    }
    const filename = `packlight-list-${slugify(result.listName)}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(result.json, null, 2));
  } else {
    const result = await exportListAsCsv(req.userId!, listId);
    if (!result) {
      res.status(404).json({ error: 'List not found' });
      return;
    }
    const filename = `packlight-list-${slugify(result.listName)}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(result.csv);
  }
});

// GET /api/export/trips?format=csv|json — all trips
router.get('/trips', async (req, res) => {
  const format = (req.query.format as string) || 'csv';

  if (format === 'json') {
    const data = await exportAllTripsAsJson(req.userId!);
    const filename = 'packlight-all-trips.json';
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(data, null, 2));
  } else {
    const csv = await exportAllTripsAsCsv(req.userId!);
    const filename = 'packlight-all-trips.csv';
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
});

// GET /api/export/trip/:tripId?format=csv|json — single trip
router.get('/trip/:tripId', async (req, res) => {
  const tripId = parseInt(req.params.tripId, 10);
  if (isNaN(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID' });
    return;
  }

  const format = (req.query.format as string) || 'csv';

  if (format === 'json') {
    const result = await exportTripAsJson(req.userId!, tripId);
    if (!result) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    const filename = `packlight-trip-${slugify(result.tripName)}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(result.json, null, 2));
  } else {
    const result = await exportTripAsCsv(req.userId!, tripId);
    if (!result) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    const filename = `packlight-trip-${slugify(result.tripName)}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(result.csv);
  }
});

// GET /api/export/items?format=csv|json
router.get('/items', async (req, res) => {
  const format = (req.query.format as string) || 'csv';

  if (format === 'json') {
    const data = await exportItemsAsJson(req.userId!);
    const filename = 'packlight-items.json';
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(data, null, 2));
  } else {
    const csv = await exportItemsAsCsv(req.userId!);
    const filename = 'packlight-items.csv';
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
});

export { router as exportRouter };
