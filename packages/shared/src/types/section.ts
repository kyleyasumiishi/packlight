export interface ListSection {
  id: number;
  listId: number;
  name: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface CreateSectionInput {
  name: string;
}

export interface UpdateSectionInput {
  name: string;
}
