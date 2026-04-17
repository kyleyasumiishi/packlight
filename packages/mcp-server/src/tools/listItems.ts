import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ApiClient } from '../apiClient.js';

export function registerListItemTools(server: McpServer, client: ApiClient): void {
  server.tool(
    'add_to_list',
    'Add a catalog item to a packing list (optionally in a specific section)',
    {
      tripId: z.number().describe('The trip ID'),
      listId: z.number().describe('The list ID'),
      itemId: z.number().describe('The catalog item ID to add'),
      sectionId: z.number().optional().describe('Section ID (omit for Uncategorized)'),
    },
    async ({ tripId, listId, itemId, sectionId }) => {
      const listItem = await client.addToList(tripId, listId, {
        itemId,
        sectionId: sectionId ?? null,
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(listItem, null, 2) }],
      };
    },
  );

  server.tool(
    'remove_from_list',
    'Remove an item from a packing list',
    {
      tripId: z.number().describe('The trip ID'),
      listId: z.number().describe('The list ID'),
      listItemId: z.number().describe('The list item ID to remove'),
    },
    async ({ tripId, listId, listItemId }) => {
      await client.removeFromList(tripId, listId, listItemId);
      return {
        content: [{ type: 'text', text: `Removed list item ${listItemId} from list ${listId}` }],
      };
    },
  );

  server.tool(
    'toggle_packed',
    'Mark an item as packed or unpacked in a list',
    {
      tripId: z.number().describe('The trip ID'),
      listId: z.number().describe('The list ID'),
      listItemId: z.number().describe('The list item ID'),
      isPacked: z.boolean().describe('Set to true for packed, false for unpacked'),
    },
    async ({ tripId, listId, listItemId, isPacked }) => {
      const listItem = await client.togglePacked(tripId, listId, listItemId, isPacked);
      return {
        content: [{ type: 'text', text: JSON.stringify(listItem, null, 2) }],
      };
    },
  );
}
