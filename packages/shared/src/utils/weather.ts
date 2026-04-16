import type { WeatherSummary } from '../types/weather.js';

export function formatWeatherSummary(weather: WeatherSummary): string {
  const tempRange = `${Math.round(weather.tempMinC)}°C – ${Math.round(weather.tempMaxC)}°C`;
  const label = weather.isForecast ? 'Forecast' : 'Historical avg.';
  return `${label}: ${tempRange}. ${weather.conditionLabel}`;
}
