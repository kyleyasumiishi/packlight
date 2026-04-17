import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ApiClient } from '../apiClient.js';

export function registerListTools(server: McpServer, client: ApiClient): void {
  server.tool(
    'list_packing_lists',
    'List all packing lists for a trip',
    { tripId: z.number().describe('The trip ID') },
    async ({ tripId }) => {
      const lists = await client.listPackingLists(tripId);
      return {
        content: [{ type: 'text', text: JSON.stringify(lists, null, 2) }],
      };
    },
  );

  server.tool(
    'get_list',
    'Get a packing list with sections and items',
    {
      tripId: z.number().describe('The trip ID'),
      listId: z.number().describe('The list ID'),
    },
    async ({ tripId, listId }) => {
      const [list, sections, items] = await Promise.all([
        client.getList(tripId, listId),
        client.listSections(tripId, listId),
        client.getListItems(tripId, listId),
      ]);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({ list, sections, items }, null, 2),
        }],
      };
    },
  );

  server.tool(
    'create_list',
    'Create a new packing list in a trip',
    {
      tripId: z.number().describe('The trip ID'),
      name: z.string().describe('List name'),
    },
    async ({ tripId, name }) => {
      const list = await client.createList(tripId, { name });
      return {
        content: [{ type: 'text', text: JSON.stringify(list, null, 2) }],
      };
    },
  );
}
