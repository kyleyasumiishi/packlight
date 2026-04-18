import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { Trip, CreateTripInput, UpdateTripInput } from 'shared';
import { getTrips, createTrip, toggleFavorite } from '../api/trips.js';
import { TripCard } from '../components/trips/TripCard.js';
import { TripForm } from '../components/trips/TripForm.js';
import { Pagination } from '../components/ui/Pagination.js';
import { useTripsPerPage, paginate } from '../hooks/usePerPage.js';
import { useCompactView } from '../hooks/useCompactView.js';

function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return '';
  const fmt = (d: string) => {
    const date = new Date(d + 'T00:00:00Z');
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  };
  if (start && end) return `${fmt(start)} — ${fmt(end)}`;
  if (start) return `From ${fmt(start)}`;
  return `Until ${fmt(end!)}`;
}

export function TripsPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [page, setPage] = useState(1);
  const { perPage } = useTripsPerPage();
  const { compactView } = useCompactView();

  const { pageItems, totalPages, clampedPage } = paginate(trips, page, perPage);

  // Auto-correct page if it's out of bounds (e.g. after deleting items)
  useEffect(() => {
    if (clampedPage !== page) setPage(clampedPage);
  }, [clampedPage, page]);

  const loadTrips = useCallback(async () => {
    try {
      const data = await getTrips();
      setTrips(data);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  // Reset to page 1 when perPage changes
  useEffect(() => {
    setPage(1);
  }, [perPage]);

  async function handleToggleFavorite(tripId: number) {
    // Optimistic update
    setTrips((prev) =>
      prev.map((t) => (t.id === tripId ? { ...t, isFavorite: !t.isFavorite } : t)),
    );
    try {
      await toggleFavorite(String(tripId));
    } catch {
      await loadTrips();
    }
  }

  async function handleCreate(input: CreateTripInput | UpdateTripInput) {
    await createTrip(input as CreateTripInput);
    setShowForm(false);
    await loadTrips();
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 pb-24 md:pb-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Trips</h1>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
        >
          + New Trip
        </button>
      </div>

      {showForm && (
        <div className="mb-8 p-6 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Create Trip</h2>
          <TripForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
        </div>
      )}

      {trips.length === 0 && !showForm ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-gray-300 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">No trips yet</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-4">Create your first trip to start packing light.</p>
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
          >
            + New Trip
          </button>
        </div>
      ) : (
        <>
          {compactView ? (
            <div className="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden divide-y divide-gray-100 dark:divide-gray-800">
              {pageItems.map((trip) => (
                <div key={trip.id} className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleFavorite(trip.id)}
                    className={`pl-4 py-2.5 flex-shrink-0 ${trip.isFavorite ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600 hover:text-yellow-400'}`}
                    aria-label={trip.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill={trip.isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                    </svg>
                  </button>
                <Link
                  to={`/trips/${trip.id}`}
                  className="flex-1 flex items-center gap-3 pr-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors min-w-0"
                >
                  <span className="flex-1 min-w-0 font-medium text-sm text-gray-900 dark:text-white truncate">
                    {trip.name}
                  </span>
                  {trip.destination && (
                    <span className="hidden sm:inline text-xs text-gray-500 dark:text-gray-400 truncate max-w-[150px]">
                      {trip.destination}
                    </span>
                  )}
                  {(trip.startDate || trip.endDate) && (
                    <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap flex-shrink-0">
                      {formatDateRange(trip.startDate, trip.endDate)}
                    </span>
                  )}
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300 dark:text-gray-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {pageItems.map((trip) => (
                <TripCard key={trip.id} trip={trip} showStar onToggleFavorite={handleToggleFavorite} />
              ))}
            </div>
          )}
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
