import type { WeatherSummary } from 'shared';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const CLIMATE_URL = 'https://climate-api.open-meteo.com/v1/climate';

// WMO weather condition codes → labels
const WMO_CODES: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

export async function geocodeDestination(
  destination: string,
): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `${GEOCODING_URL}?name=${encodeURIComponent(destination)}&count=1&language=en`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = (await res.json()) as { results?: { latitude: number; longitude: number }[] };
    if (!data.results || data.results.length === 0) return null;

    return { lat: data.results[0].latitude, lng: data.results[0].longitude };
  } catch {
    return null;
  }
}

function daysBetween(dateStr: string, now: Date): number {
  const target = new Date(dateStr + 'T00:00:00Z');
  const diff = target.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export async function fetchForecast(
  lat: number,
  lng: number,
  startDate: string,
  endDate: string,
): Promise<WeatherSummary | null> {
  try {
    const url = `${FORECAST_URL}?latitude=${lat}&longitude=${lng}&start_date=${startDate}&end_date=${endDate}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      daily?: {
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_sum: number[];
        weather_code: number[];
      };
    };

    if (!data.daily) return null;

    const { temperature_2m_max, temperature_2m_min, precipitation_sum, weather_code } = data.daily;

    const tempMaxC = Math.round(Math.max(...temperature_2m_max));
    const tempMinC = Math.round(Math.min(...temperature_2m_min));
    const precipitationMm = Math.round(precipitation_sum.reduce((a, b) => a + b, 0));

    // Pick most frequent weather code for condition label
    const codeCounts = new Map<number, number>();
    for (const code of weather_code) {
      codeCounts.set(code, (codeCounts.get(code) || 0) + 1);
    }
    let dominantCode = weather_code[0];
    let maxCount = 0;
    for (const [code, count] of codeCounts) {
      if (count > maxCount) {
        dominantCode = code;
        maxCount = count;
      }
    }
    const conditionLabel = WMO_CODES[dominantCode] || 'Variable conditions';

    return {
      destination: '',
      lat,
      lng,
      isForecast: true,
      tempMinC,
      tempMaxC,
      precipitationMm,
      conditionLabel,
      fetchedAt: Math.floor(Date.now() / 1000),
    };
  } catch {
    return null;
  }
}

export async function fetchClimate(
  lat: number,
  lng: number,
  startDate: string,
  endDate: string,
): Promise<WeatherSummary | null> {
  try {
    // Climate API returns daily data for a historical range — we aggregate by matching months
    const startMonth = new Date(startDate + 'T00:00:00Z').getUTCMonth() + 1;
    const endMonth = new Date(endDate + 'T00:00:00Z').getUTCMonth() + 1;

    const url = `${CLIMATE_URL}?latitude=${lat}&longitude=${lng}&start_date=1991-01-01&end_date=2020-12-31&models=EC_Earth3P_HR&daily=temperature_2m_max,temperature_2m_min,precipitation_sum`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      daily?: {
        time: string[];
        temperature_2m_max: (number | null)[];
        temperature_2m_min: (number | null)[];
        precipitation_sum: (number | null)[];
      };
    };

    if (!data.daily) return null;

    // Build set of target months
    const months = new Set<number>();
    if (startMonth <= endMonth) {
      for (let m = startMonth; m <= endMonth; m++) months.add(m);
    } else {
      for (let m = startMonth; m <= 12; m++) months.add(m);
      for (let m = 1; m <= endMonth; m++) months.add(m);
    }

    // Filter daily entries by matching month, aggregate
    const maxTemps: number[] = [];
    const minTemps: number[] = [];
    let totalPrecip = 0;
    let precipCount = 0;

    for (let i = 0; i < data.daily.time.length; i++) {
      // time format: "YYYY-MM-DD" — extract month directly
      const month = parseInt(data.daily.time[i].substring(5, 7), 10);
      if (!months.has(month)) continue;

      const tMax = data.daily.temperature_2m_max[i];
      const tMin = data.daily.temperature_2m_min[i];
      const precip = data.daily.precipitation_sum[i];

      if (tMax !== null) maxTemps.push(tMax);
      if (tMin !== null) minTemps.push(tMin);
      if (precip !== null) {
        totalPrecip += precip;
        precipCount++;
      }
    }

    if (maxTemps.length === 0 || minTemps.length === 0) return null;

    // Average the highs and lows across all matching days
    const tempMaxC = Math.round(maxTemps.reduce((a, b) => a + b, 0) / maxTemps.length);
    const tempMinC = Math.round(minTemps.reduce((a, b) => a + b, 0) / minTemps.length);
    const avgDailyPrecip = precipCount > 0 ? totalPrecip / precipCount : 0;
    // Monthly average precipitation (avg daily * 30)
    const avgMonthlyPrecip = Math.round(avgDailyPrecip * 30);

    let precipLabel = 'low rainfall';
    if (avgMonthlyPrecip > 150) precipLabel = 'heavy rainfall';
    else if (avgMonthlyPrecip > 80) precipLabel = 'moderate rainfall';

    const tempMaxF = Math.round(tempMaxC * 9 / 5 + 32);
    const tempMinF = Math.round(tempMinC * 9 / 5 + 32);
    const conditionLabel = `Avg. high ${tempMaxF}°F, low ${tempMinF}°F, ${precipLabel}`;

    return {
      destination: '',
      lat,
      lng,
      isForecast: false,
      tempMinC,
      tempMaxC,
      precipitationMm: avgMonthlyPrecip,
      conditionLabel,
      fetchedAt: Math.floor(Date.now() / 1000),
    };
  } catch {
    return null;
  }
}

export async function fetchWeather(
  destination: string,
  lat: number,
  lng: number,
  startDate: string | null,
  endDate: string | null,
): Promise<WeatherSummary | null> {
  if (!startDate && !endDate) return null;

  const effectiveStart = startDate || endDate!;
  const effectiveEnd = endDate || startDate!;
  const now = new Date();
  const daysUntilStart = daysBetween(effectiveStart, now);

  let result: WeatherSummary | null;

  // Open-Meteo forecast API supports up to 16 days out
  if (daysUntilStart <= 16 && daysUntilStart >= 0) {
    // Clamp end date to 16 days from now for forecast
    const maxForecastDate = new Date(now.getTime() + 16 * 24 * 60 * 60 * 1000);
    const clampedEnd = new Date(effectiveEnd + 'T00:00:00Z') > maxForecastDate
      ? maxForecastDate.toISOString().split('T')[0]
      : effectiveEnd;
    result = await fetchForecast(lat, lng, effectiveStart, clampedEnd);
  } else {
    result = await fetchClimate(lat, lng, effectiveStart, effectiveEnd);
  }

  if (result) {
    result.destination = destination;
  }

  return result;
}

const SIX_HOURS = 6 * 60 * 60;

export function isWeatherCacheValid(weatherFetchedAt: number | null): boolean {
  if (weatherFetchedAt === null) return false;
  const now = Math.floor(Date.now() / 1000);
  return now - weatherFetchedAt < SIX_HOURS;
}
