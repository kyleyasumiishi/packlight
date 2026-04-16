import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { copyTrip } from '../../api/trips.js';

interface TripCopyButtonProps {
  tripId: string;
}

export function TripCopyButton({ tripId }: TripCopyButtonProps) {
  const navigate = useNavigate();
  const [copying, setCopying] = useState(false);

  async function handleCopy() {
    setCopying(true);
    try {
      const newTrip = await copyTrip(tripId);
      navigate(`/trips/${newTrip.id}`);
    } catch {
      setCopying(false);
    }
  }

  return (
    <button
      onClick={handleCopy}
      disabled={copying}
      className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
    >
      {copying ? 'Copying...' : 'Copy Trip'}
    </button>
  );
}
