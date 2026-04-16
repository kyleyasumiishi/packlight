import type { WeatherSummary } from 'shared';

function cToF(c: number): number {
  return Math.round(c * 9 / 5 + 32);
}

interface TripWeatherProps {
  weather: WeatherSummary | null | undefined;
  destination: string | null;
}

export function TripWeather({ weather, destination }: TripWeatherProps) {
  if (!destination) return null;

  if (!weather) {
    return (
      <div className="px-4 py-3 rounded-lg bg-gray-100 dark:bg-gray-800 text-sm text-gray-500 dark:text-gray-400">
        Weather unavailable for this destination
      </div>
    );
  }

  return (
    <div className="px-4 py-3 rounded-lg bg-gray-100 dark:bg-gray-800">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {weather.isForecast ? 'Forecast' : 'Historical avg.'}
        </span>
      </div>
      <div className="flex items-baseline gap-3">
        <span className="text-lg font-semibold text-gray-900 dark:text-white">
          {cToF(weather.tempMinC)}°F — {cToF(weather.tempMaxC)}°F
        </span>
        {weather.precipitationMm > 0 && (
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {weather.precipitationMm}mm precip
          </span>
        )}
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
        {weather.conditionLabel}
      </p>
    </div>
  );
}
