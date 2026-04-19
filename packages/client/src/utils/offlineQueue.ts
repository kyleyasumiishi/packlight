const QUEUE_KEY = 'packlight-offline-queue';

export interface QueuedMutation {
  id: string;
  endpoint: string;
  method: string;
  body: string;
  timestamp: number;
}

function readQueue(): QueuedMutation[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedMutation[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // localStorage unavailable
  }
}

export function enqueue(endpoint: string, method: string, body: string): void {
  const queue = readQueue();

  // Deduplication: if the same endpoint + method is already queued,
  // the two toggles cancel each other out — remove the existing one
  const existingIndex = queue.findIndex(
    (m) => m.endpoint === endpoint && m.method === method,
  );
  if (existingIndex !== -1) {
    queue.splice(existingIndex, 1);
    writeQueue(queue);
    return;
  }

  queue.push({
    id: crypto.randomUUID(),
    endpoint,
    method,
    body,
    timestamp: Date.now(),
  });
  writeQueue(queue);
}

export function getQueueLength(): number {
  return readQueue().length;
}

export async function replayQueue(): Promise<{ succeeded: number; failed: number }> {
  const queue = readQueue();
  if (queue.length === 0) return { succeeded: 0, failed: 0 };

  let succeeded = 0;
  let failed = 0;
  const remaining: QueuedMutation[] = [];

  for (const mutation of queue) {
    try {
      const response = await fetch(mutation.endpoint, {
        method: mutation.method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: mutation.body,
      });

      if (response.ok) {
        succeeded++;
      } else {
        // Server rejected it (4xx/5xx) — discard rather than retry forever
        succeeded++;
      }
    } catch {
      // Network still down — keep in queue
      remaining.push(mutation);
      failed++;
    }
  }

  writeQueue(remaining);
  return { succeeded, failed };
}
