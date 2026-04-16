export interface WeatherSummary {
  destination: string;
  lat: number;
  lng: number;
  isForecast: boolean;             // true = actual forecast, false = historical averages
  tempMinC: number;
  tempMaxC: number;
  precipitationMm: number;
  conditionLabel: string;          // e.g. "Partly cloudy, some rain expected"
  fetchedAt: number;               // Unix timestamp for cache freshness
}
