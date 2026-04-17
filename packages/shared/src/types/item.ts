export type WeightUnit = 'g' | 'lb';

export interface Item {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  weight: number | null;
  weightUnit: WeightUnit | null;
  photoUrl: string | null;
  notes: string | null;
  category: string | null;
  createdAt: number;
  updatedAt: number;
  tripCount?: number;              // Derived: "used in N trips"
}

export interface CreateItemInput {
  name: string;
  description?: string;
  weight?: number;
  weightUnit?: WeightUnit;
  photoUrl?: string;
  notes?: string;
  category?: string;
}

export interface UpdateItemInput {
  name?: string;
  description?: string | null;
  weight?: number | null;
  weightUnit?: WeightUnit | null;
  photoUrl?: string | null;
  notes?: string | null;
  category?: string | null;
}
