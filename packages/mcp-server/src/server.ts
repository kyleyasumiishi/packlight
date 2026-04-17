import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ApiClient } from './apiClient.js';
import { registerTripTools } from './tools/trips.js';
import { registerListTools } from './tools/lists.js';
import { registerItemTools } from './tools/items.js';
import { registerListItemTools } from './tools/listItems.js';

export function createMcpServer(apiClient: ApiClient): McpServer {
  const server = new McpServer({
    name: 'packlight',
    version: '1.0.0',
  });

  registerTripTools(server, apiClient);
  registerListTools(server, apiClient);
  registerItemTools(server, apiClient);
  registerListItemTools(server, apiClient);

  return server;
}
