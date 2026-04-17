import { z } from 'zod';

export const addToListSchema = z.object({
  itemId: z.number().int().positive(),
  sectionId: z.number().int().positive().nullable().optional(),
});

export const updateListItemSchema = z.object({
  isPacked: z.boolean().optional(),
  sectionId: z.number().int().positive().nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
  quantity: z.number().int().min(1).max(99).optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const reorderListItemsSchema = z.object({
  updates: z.array(
    z.object({
      id: z.number().int().positive(),
      sectionId: z.number().int().positive().nullable(),
      sortOrder: z.number().int().min(0),
    }),
  ).min(1, 'At least one update required'),
});
