import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ApiClient } from '../apiClient.js';

export function registerTripTools(server: McpServer, client: ApiClient): void {
  server.tool(
    'list_trips',
    'List all trips for the authenticated user',
    {},
    async () => {
      const trips = await client.listTrips();
      return {
        content: [{ type: 'text', text: JSON.stringify(trips, null, 2) }],
      };
    },
  );

  server.tool(
    'get_trip',
    'Get trip detail including lists and weather',
    { tripId: z.number().describe('The trip ID to retrieve') },
    async ({ tripId }) => {
      const trip = await client.getTrip(tripId);
      return {
        content: [{ type: 'text', text: JSON.stringify(trip, null, 2) }],
      };
    },
  );

  server.tool(
    'create_trip',
    'Create a new trip',
    {
      name: z.string().describe('Trip name'),
      destination: z.string().optional().describe('Trip destination (used for weather)'),
      description: z.string().optional().describe('Trip description'),
      startDate: z.string().optional().describe('Start date (YYYY-MM-DD)'),
      endDate: z.string().optional().describe('End date (YYYY-MM-DD)'),
    },
    async (args) => {
      const trip = await client.createTrip(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(trip, null, 2) }],
      };
    },
  );

  server.tool(
    'copy_trip',
    'Deep copy an existing trip by ID (lists, sections, items all duplicated)',
    { tripId: z.number().describe('The trip ID to copy') },
    async ({ tripId }) => {
      const trip = await client.copyTrip(tripId);
      return {
        content: [{ type: 'text', text: JSON.stringify(trip, null, 2) }],
      };
    },
  );
}
