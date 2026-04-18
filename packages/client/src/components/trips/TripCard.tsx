import { Link } from 'react-router-dom';
import type { Trip } from 'shared';
import { CoverImage } from '../ui/CoverImage.js';

interface TripCardProps {
  trip: Trip;
  showStar?: boolean;
  onToggleFavorite?: (tripId: number) => void;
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

export function TripCard({ trip, showStar, onToggleFavorite }: TripCardProps) {
  return (
    <div className="relative bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors">
      {showStar && onToggleFavorite && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite(trip.id);
          }}
          className="absolute top-2 right-2 z-10 p-1.5 rounded-full bg-black/30 hover:bg-black/50 transition-colors"
          aria-label={trip.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${trip.isFavorite ? 'text-yellow-400' : 'text-white/70'}`} viewBox="0 0 24 24" fill={trip.isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
          </svg>
        </button>
      )}
      <Link to={`/trips/${trip.id}`} className="block">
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
    </div>
  );
}
