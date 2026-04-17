import { z } from 'zod';

export const createItemSchema = z.object({
  name: z.string().min(1, 'Item name is required').max(200),
  description: z.string().max(2000).optional(),
  weight: z.number().min(0).optional(),
  weightUnit: z.enum(['g', 'lb']).optional(),
  photoUrl: z.string().url('Invalid URL').max(2000).optional().or(z.literal('')),
  notes: z.string().max(5000).optional(),
  category: z.string().max(100).optional(),
});

export const updateItemSchema = z.object({
  name: z.string().min(1, 'Item name is required').max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  weight: z.number().min(0).optional().nullable(),
  weightUnit: z.enum(['g', 'lb']).optional().nullable(),
  photoUrl: z.string().url('Invalid URL').max(2000).optional().nullable().or(z.literal('')),
  notes: z.string().max(5000).optional().nullable(),
  category: z.string().max(100).optional().nullable(),
});
