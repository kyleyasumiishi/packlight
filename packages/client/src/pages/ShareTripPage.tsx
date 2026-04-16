import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import type { WeatherSummary } from 'shared';
import { getSharedTrip } from '../api/trips.js';
import { CoverImage } from '../components/ui/CoverImage.js';
import { TripWeather } from '../components/trips/TripWeather.js';

interface SharedTripData {
  name: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  coverImageUrl: string | null;
  weather: WeatherSummary | null;
  lists: {
    name: string;
    sortOrder: number;
    showSections: boolean;
    displayWeightUnit: string;
    sections: { name: string; sortOrder: number }[];
    items: {
      name: string;
      category: string | null;
      weight: number | null;
      weightUnit: string | null;
      quantity: number;
      isPacked: boolean;
      sectionName: string;
    }[];
  }[];
}

function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return '';
  const fmt = (d: string) => {
    const date = new Date(d + 'T00:00:00Z');
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  };
  if (start && end) return `${fmt(start)} — ${fmt(end)}`;
  if (start) return `From ${fmt(start)}`;
  return `Until ${fmt(end!)}`;
}

export function ShareTripPage() {
  const { shareToken } = useParams();
  const [trip, setTrip] = useState<SharedTripData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!shareToken) return;
    getSharedTrip(shareToken)
      .then((data) => setTrip(data as SharedTripData))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [shareToken]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !trip) {
    return (
      <div className="min-h-[100dvh] bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Trip Not Found</h1>
          <p className="text-gray-500 dark:text-gray-400">This shared link may have been revoked or doesn't exist.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gray-50 dark:bg-gray-950">
      {/* View only banner */}
      <div className="bg-emerald-500 text-white text-center py-2 text-sm font-medium">
        View only — shared packing list
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Cover image */}
        <CoverImage
          url={trip.coverImageUrl}
          alt={trip.name}
          className="w-full h-48 sm:h-64 rounded-lg mb-6"
        />

        {/* Trip header */}
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{trip.name}</h1>
        {trip.destination && (
          <p className="text-gray-500 dark:text-gray-400 mt-1">{trip.destination}</p>
        )}
        {(trip.startDate || trip.endDate) && (
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            {formatDateRange(trip.startDate, trip.endDate)}
          </p>
        )}

        {/* Weather */}
        <div className="mt-4">
          <TripWeather weather={trip.weather} destination={trip.destination} />
        </div>

        {/* Lists */}
        {trip.lists.length > 0 && (
          <div className="mt-8 space-y-6">
            {trip.lists
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((list, listIdx) => {
                // Group items by section
                const sectionNames = [...list.sections.sort((a, b) => a.sortOrder - b.sortOrder).map((s) => s.name), 'Uncategorized'];
                const itemsBySection = new Map<string, typeof list.items>();
                for (const item of list.items) {
                  const section = item.sectionName;
                  if (!itemsBySection.has(section)) itemsBySection.set(section, []);
                  itemsBySection.get(section)!.push(item);
                }

                return (
                  <div key={listIdx} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden">
                    <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
                      <h3 className="font-semibold text-gray-900 dark:text-white">{list.name}</h3>
                    </div>

                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                      {sectionNames
                        .filter((name) => itemsBySection.has(name))
                        .map((sectionName) => (
                          <div key={sectionName}>
                            {sectionName !== 'Uncategorized' && (
                              <div className="px-4 py-2 bg-gray-50/50 dark:bg-gray-800/30">
                                <span className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                                  {sectionName}
                                </span>
                              </div>
                            )}
                            {itemsBySection.get(sectionName)!.map((item, itemIdx) => (
                              <div
                                key={itemIdx}
                                className={`px-4 py-2.5 flex items-center gap-3 ${item.isPacked ? 'opacity-50' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={item.isPacked}
                                  readOnly
                                  className="h-4 w-4 rounded border-gray-300 text-emerald-500 cursor-default"
                                />
                                <span className={`flex-1 text-sm text-gray-900 dark:text-white ${item.isPacked ? 'line-through' : ''}`}>
                                  {item.name}
                                  {item.quantity > 1 && (
                                    <span className="text-gray-400 dark:text-gray-500 ml-1">x{item.quantity}</span>
                                  )}
                                </span>
                                {item.category && (
                                  <span className="text-xs text-gray-400 dark:text-gray-500">{item.category}</span>
                                )}
                                {item.weight !== null && item.weightUnit && (
                                  <span className="text-xs text-gray-400 dark:text-gray-500 tabular-nums">
                                    {item.weight}{item.weightUnit}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        ))}
                    </div>

                    {list.items.length === 0 && (
                      <div className="px-4 py-6 text-center text-sm text-gray-400 dark:text-gray-500">
                        No items in this list
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 text-center text-xs text-gray-400 dark:text-gray-600">
          Shared via PackLight
        </div>
      </div>
    </div>
  );
}
