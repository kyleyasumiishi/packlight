import type { ApiError } from 'shared';
import { getCached, setCache } from './offlineCache.js';

export class ApiRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

/** Returns true if the error is a network failure (not an HTTP error). */
export function isNetworkError(err: unknown): boolean {
  if (!(err instanceof TypeError)) return false;
  const msg = err.message;
  return (
    msg === 'Failed to fetch' || // Chrome
    msg === 'NetworkError when attempting to fetch resource.' || // Firefox
    msg === 'The Internet connection appears to be offline.' || // Safari
    msg === 'Load failed' // Safari (alternate)
  );
}

export async function client<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const method = options.method?.toUpperCase() ?? 'GET';
  const isGet = method === 'GET';

  try {
    const response = await fetch(endpoint, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({ error: 'Request failed' }))) as ApiError;
      throw new ApiRequestError(response.status, body.error);
    }

    const data = await response.json() as T;

    // Cache successful GET responses for offline use
    if (isGet) {
      setCache(endpoint, data);
    }

    return data;
  } catch (err) {
    // On network failure for GET requests, try to serve from cache
    if (isGet && isNetworkError(err)) {
      const cached = getCached<T>(endpoint);
      if (cached) {
        return cached.data;
      }
    }
    throw err;
  }
}
