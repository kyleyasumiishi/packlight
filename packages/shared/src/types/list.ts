import type { WeightUnit } from './item.js';

export interface PackingList {
  id: number;
  tripId: number;
  name: string;
  sortOrder: number;
  showSections: boolean;
  displayWeightUnit: WeightUnit;   // Persisted user preference for this list
  createdAt: number;
  updatedAt: number;
  totalWeight?: number | null;     // Computed on fetch
  packedCount?: number;            // Computed on fetch
  totalCount?: number;             // Computed on fetch
}

export interface CreateListInput {
  name: string;
}

export interface UpdateListInput {
  name?: string;
  showSections?: boolean;
  displayWeightUnit?: WeightUnit;
}
