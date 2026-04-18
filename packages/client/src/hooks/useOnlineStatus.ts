import { useState, useEffect, useCallback } from 'react';
import { replayQueue, getQueueLength } from '../utils/offlineQueue.js';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(() => getQueueLength());
  const [syncing, setSyncing] = useState(false);

  const refreshPendingCount = useCallback(() => {
    setPendingCount(getQueueLength());
  }, []);

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      // Auto-replay queued mutations when back online
      const count = getQueueLength();
      if (count > 0) {
        setSyncing(true);
        replayQueue().then(() => {
          setSyncing(false);
          refreshPendingCount();
        });
      }
    }

    function handleOffline() {
      setIsOnline(false);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshPendingCount]);

  return { isOnline, pendingCount, syncing, refreshPendingCount };
}
