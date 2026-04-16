process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_URL = ':memory:';

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { geocodeDestination, fetchForecast, fetchClimate, fetchWeather, isWeatherCacheValid } from '../services/weather.js';

// Mock global fetch
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

beforeEach(() => {
  mockFetch.mockReset();
});

describe('geocodeDestination', () => {
  it('returns lat/lng for a valid destination', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [{ latitude: 35.6762, longitude: 139.6503 }],
      }),
    });

    const result = await geocodeDestination('Tokyo');
    expect(result).toEqual({ lat: 35.6762, lng: 139.6503 });
    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockFetch.mock.calls[0][0]).toContain('name=Tokyo');
  });

  it('returns null for empty results', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ results: [] }),
    });

    const result = await geocodeDestination('xyzzy_invalid');
    expect(result).toBeNull();
  });

  it('returns null when results key is missing', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const result = await geocodeDestination('nowhere');
    expect(result).toBeNull();
  });

  it('returns null on fetch error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const result = await geocodeDestination('Tokyo');
    expect(result).toBeNull();
  });

  it('returns null on non-ok response', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false });

    const result = await geocodeDestination('Tokyo');
    expect(result).toBeNull();
  });
});

describe('fetchForecast', () => {
  it('returns WeatherSummary with isForecast: true', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_max: [25, 27, 26],
          temperature_2m_min: [18, 19, 17],
          precipitation_sum: [0, 5, 2],
          weather_code: [1, 3, 1],
        },
      }),
    });

    const result = await fetchForecast(35.6762, 139.6503, '2026-04-20', '2026-04-22');
    expect(result).not.toBeNull();
    expect(result!.isForecast).toBe(true);
    expect(result!.tempMaxC).toBe(27);
    expect(result!.tempMinC).toBe(17);
    expect(result!.precipitationMm).toBe(7);
    expect(result!.conditionLabel).toBe('Mainly clear');
  });

  it('returns null when daily data is missing', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const result = await fetchForecast(35.6762, 139.6503, '2026-04-20', '2026-04-22');
    expect(result).toBeNull();
  });

  it('returns null on API error', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false });

    const result = await fetchForecast(35.6762, 139.6503, '2026-04-20', '2026-04-22');
    expect(result).toBeNull();
  });
});

describe('fetchClimate', () => {
  it('returns WeatherSummary with isForecast: false', async () => {
    // Daily data: 3 July days, 3 August days, 3 January days (should be filtered out)
    const times = [
      '1991-01-01', '1991-01-02', '1991-01-03',
      '1991-07-01', '1991-07-02', '1991-07-03',
      '1991-08-01', '1991-08-02', '1991-08-03',
    ];
    const maxTemps = [5, 6, 7, 30, 31, 32, 29, 30, 31];
    const minTemps = [-2, -1, 0, 22, 23, 24, 21, 22, 23];
    const precips = [10, 12, 8, 5, 3, 6, 4, 8, 5];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        daily: {
          time: times,
          temperature_2m_max: maxTemps,
          temperature_2m_min: minTemps,
          precipitation_sum: precips,
        },
      }),
    });

    // Query July-August range — January data should be excluded
    const result = await fetchClimate(35.6762, 139.6503, '2027-07-01', '2027-08-31');
    expect(result).not.toBeNull();
    expect(result!.isForecast).toBe(false);
    // Average of July+August max temps: (30+31+32+29+30+31)/6 ≈ 30.5 → 31
    expect(result!.tempMaxC).toBe(31);
    // Average of July+August min temps: (22+23+24+21+22+23)/6 ≈ 22.5 → 23
    expect(result!.tempMinC).toBe(23);
    expect(result!.conditionLabel).toContain('Avg. high');
  });

  it('returns null on API error', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false });

    const result = await fetchClimate(35.6762, 139.6503, '2027-07-01', '2027-07-31');
    expect(result).toBeNull();
  });
});

describe('fetchWeather', () => {
  it('returns null when no dates provided', async () => {
    const result = await fetchWeather('Tokyo', 35.6762, 139.6503, null, null);
    expect(result).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('sets destination on the result', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_max: [25],
          temperature_2m_min: [18],
          precipitation_sum: [0],
          weather_code: [1],
        },
      }),
    });

    const today = new Date();
    const tomorrow = new Date(today.getTime() + 86400000);
    const dateStr = tomorrow.toISOString().split('T')[0];

    const result = await fetchWeather('Tokyo', 35.6762, 139.6503, dateStr, dateStr);
    expect(result).not.toBeNull();
    expect(result!.destination).toBe('Tokyo');
  });
});

describe('isWeatherCacheValid', () => {
  it('returns false for null', () => {
    expect(isWeatherCacheValid(null)).toBe(false);
  });

  it('returns true for recent timestamp', () => {
    const recent = Math.floor(Date.now() / 1000) - 100;
    expect(isWeatherCacheValid(recent)).toBe(true);
  });

  it('returns false for old timestamp', () => {
    const old = Math.floor(Date.now() / 1000) - 7 * 60 * 60; // 7 hours ago
    expect(isWeatherCacheValid(old)).toBe(false);
  });
});
