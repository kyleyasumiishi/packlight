import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ApiClient } from '../apiClient.js';

export function registerItemTools(server: McpServer, client: ApiClient): void {
  server.tool(
    'search_items',
    'Search the global item catalog by name',
    { query: z.string().describe('Search query string') },
    async ({ query }) => {
      const items = await client.searchItems(query);
      return {
        content: [{ type: 'text', text: JSON.stringify(items, null, 2) }],
      };
    },
  );

  server.tool(
    'add_item',
    'Create a new item in the global catalog',
    {
      name: z.string().describe('Item name'),
      description: z.string().optional().describe('Item description'),
      weight: z.number().optional().describe('Item weight'),
      weightUnit: z.enum(['g', 'lb']).optional().describe('Weight unit'),
      category: z.string().optional().describe('Item category'),
    },
    async (args) => {
      const item = await client.createItem(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(item, null, 2) }],
      };
    },
  );

  server.tool(
    'update_item',
    'Update an existing item in the catalog',
    {
      itemId: z.number().describe('The item ID to update'),
      name: z.string().optional().describe('New item name'),
      description: z.string().optional().describe('New description'),
      weight: z.number().optional().describe('New weight'),
      weightUnit: z.enum(['g', 'lb']).optional().describe('New weight unit'),
      category: z.string().optional().describe('New category'),
    },
    async ({ itemId, ...updates }) => {
      const item = await client.updateItem(itemId, updates);
      return {
        content: [{ type: 'text', text: JSON.stringify(item, null, 2) }],
      };
    },
  );
}
