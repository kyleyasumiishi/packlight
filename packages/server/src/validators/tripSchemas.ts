import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createTripSchema = z.object({
  name: z.string().min(1, 'Trip name is required').max(200),
  destination: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
  coverImageUrl: z.string().url('Invalid URL').max(2000).optional().or(z.literal('')),
  startDate: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD').optional(),
  endDate: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD').optional(),
  notes: z.string().max(5000).optional(),
});

export const updateTripSchema = z.object({
  name: z.string().min(1, 'Trip name is required').max(200).optional(),
  destination: z.string().max(200).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  coverImageUrl: z.string().url('Invalid URL').max(2000).optional().nullable().or(z.literal('')),
  startDate: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD').optional().nullable(),
  endDate: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD').optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
});
