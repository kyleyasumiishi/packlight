import { z } from 'zod';

export const createSectionSchema = z.object({
  name: z.string().min(1, 'Section name is required').max(200),
});

export const updateSectionSchema = z.object({
  name: z.string().min(1, 'Section name is required').max(200),
});

export const reorderSectionsSchema = z.object({
  orderedIds: z.array(z.number().int().positive()).min(1, 'At least one section ID required'),
});
