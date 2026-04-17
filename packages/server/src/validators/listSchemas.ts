import { z } from 'zod';

export const createListSchema = z.object({
  name: z.string().min(1, 'List name is required').max(200),
});

export const updateListSchema = z.object({
  name: z.string().min(1, 'List name is required').max(200).optional(),
  showSections: z.boolean().optional(),
  displayWeightUnit: z.enum(['g', 'lb']).optional(),
});

export const reorderListsSchema = z.object({
  orderedIds: z.array(z.number().int().positive()).min(1, 'At least one list ID required'),
});
