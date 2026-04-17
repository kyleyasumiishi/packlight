import { Link } from 'react-router-dom';

interface ItemTripHistoryProps {
  tripHistory: { tripId: number; tripName: string }[];
}

export function ItemTripHistory({ tripHistory }: ItemTripHistoryProps) {
  if (tripHistory.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Not used in any trips yet.
      </p>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        Used in {tripHistory.length} trip{tripHistory.length !== 1 ? 's' : ''}
      </h3>
      <ul className="space-y-1">
        {tripHistory.map((trip) => (
          <li key={trip.tripId}>
            <Link
              to={`/trips/${trip.tripId}`}
              className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              {trip.tripName}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
