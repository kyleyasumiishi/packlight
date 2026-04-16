import { Link } from 'react-router-dom';
import type { Trip } from 'shared';
import { CoverImage } from '../ui/CoverImage.js';

interface TripCardProps {
  trip: Trip;
}

function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return '';
  const fmt = (d: string) => {
    const date = new Date(d + 'T00:00:00Z');
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  };
  if (start && end) return `${fmt(start)} — ${fmt(end)}`;
  if (start) return `From ${fmt(start)}`;
  return `Until ${fmt(end!)}`;
}

export function TripCard({ trip }: TripCardProps) {
  return (
    <Link
      to={`/trips/${trip.id}`}
      className="block bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors"
    >
      <CoverImage
        url={trip.coverImageUrl}
        alt={trip.name}
        className="w-full h-40"
      />
      <div className="p-4">
        <h3 className="font-semibold text-gray-900 dark:text-white truncate">
          {trip.name}
        </h3>
        {trip.destination && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 truncate">
            {trip.destination}
          </p>
        )}
        {(trip.startDate || trip.endDate) && (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
            {formatDateRange(trip.startDate, trip.endDate)}
          </p>
        )}
      </div>
    </Link>
  );
}
