import type { WeatherSummary } from './weather.js';

export interface Trip {
  id: number;
  name: string;
  destination: string | null;
  description: string | null;
  coverImageUrl: string | null;
  startDate: string | null;       // 'YYYY-MM-DD'
  endDate: string | null;
  notes: string | null;
  shareToken: string | null;
  isFavorite: boolean;
  createdByUserId: number;
  createdAt: number;
  updatedAt: number;
  weather?: WeatherSummary | null; // Attached by server on trip fetch
}

export interface CreateTripInput {
  name: string;
  destination?: string;
  description?: string;
  coverImageUrl?: string;
  startDate?: string;
  endDate?: string;
  notes?: string;
}

export interface UpdateTripInput {
  name?: string;
  destination?: string | null;
  description?: string | null;
  coverImageUrl?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
}
