import type { ApiKey } from 'shared';
import { client } from '../utils/client.js';

export interface ApiKeyWithRawKey extends ApiKey {
  rawKey: string;
}

export async function listApiKeys(): Promise<ApiKey[]> {
  const res = await client<{ data: ApiKey[] }>('/api/keys');
  return res.data;
}

export async function createApiKey(name: string): Promise<ApiKeyWithRawKey> {
  const res = await client<{ data: ApiKeyWithRawKey }>('/api/keys', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  return res.data;
}

export async function deleteApiKey(id: number): Promise<void> {
  await client(`/api/keys/${id}`, { method: 'DELETE' });
}
