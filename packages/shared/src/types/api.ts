export interface ApiResponse<T> {
  data: T;
}

export interface ApiError {
  error: string;
  details?: unknown;
}

export interface ApiKey {
  id: number;
  name: string;
  keyPrefix: string;
  createdAt: number;
}
