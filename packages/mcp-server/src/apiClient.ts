import type {
  Trip,
  PackingList,
  ListItem,
  Item,
  CreateTripInput,
  CreateListInput,
  CreateItemInput,
  UpdateItemInput,
  AddToListInput,
  ListSection,
} from 'shared';

interface ApiResponse<T> {
  data: T;
}

export class ApiClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.apiKey = apiKey;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
    };

    const options: RequestInit = { method, headers };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(`API error ${response.status}: ${(errorBody as { error: string }).error}`);
    }

    const json = (await response.json()) as ApiResponse<T>;
    return json.data;
  }

  // Trips
  async listTrips(): Promise<Trip[]> {
    return this.request<Trip[]>('GET', '/api/trips');
  }

  async getTrip(tripId: number): Promise<Trip> {
    return this.request<Trip>('GET', `/api/trips/${tripId}`);
  }

  async createTrip(input: CreateTripInput): Promise<Trip> {
    return this.request<Trip>('POST', '/api/trips', input);
  }

  async copyTrip(tripId: number): Promise<Trip> {
    return this.request<Trip>('POST', `/api/trips/${tripId}/copy`);
  }

  // Lists
  async listPackingLists(tripId: number): Promise<PackingList[]> {
    return this.request<PackingList[]>('GET', `/api/trips/${tripId}/lists`);
  }

  async getList(tripId: number, listId: number): Promise<PackingList> {
    return this.request<PackingList>('GET', `/api/trips/${tripId}/lists/${listId}`);
  }

  async createList(tripId: number, input: CreateListInput): Promise<PackingList> {
    return this.request<PackingList>('POST', `/api/trips/${tripId}/lists`, input);
  }

  // Sections
  async listSections(tripId: number, listId: number): Promise<ListSection[]> {
    return this.request<ListSection[]>('GET', `/api/trips/${tripId}/lists/${listId}/sections`);
  }

  // Items
  async searchItems(query: string): Promise<Pick<Item, 'id' | 'name' | 'category' | 'weight' | 'weightUnit'>[]> {
    return this.request('GET', `/api/items/search?q=${encodeURIComponent(query)}`);
  }

  async createItem(input: CreateItemInput): Promise<Item> {
    return this.request<Item>('POST', '/api/items', input);
  }

  async updateItem(itemId: number, input: UpdateItemInput): Promise<Item> {
    return this.request<Item>('PUT', `/api/items/${itemId}`, input);
  }

  // List Items
  async addToList(tripId: number, listId: number, input: AddToListInput): Promise<ListItem> {
    return this.request<ListItem>('POST', `/api/trips/${tripId}/lists/${listId}/list-items`, input);
  }

  async getListItems(tripId: number, listId: number): Promise<ListItem[]> {
    return this.request<ListItem[]>('GET', `/api/trips/${tripId}/lists/${listId}/list-items`);
  }

  async togglePacked(tripId: number, listId: number, listItemId: number, isPacked: boolean): Promise<ListItem> {
    return this.request<ListItem>(
      'PUT',
      `/api/trips/${tripId}/lists/${listId}/list-items/${listItemId}`,
      { isPacked },
    );
  }

  async removeFromList(tripId: number, listId: number, listItemId: number): Promise<void> {
    await this.request<{ message: string }>(
      'DELETE',
      `/api/trips/${tripId}/lists/${listId}/list-items/${listItemId}`,
    );
  }
}
