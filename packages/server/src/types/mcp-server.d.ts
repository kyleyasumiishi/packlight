declare module 'mcp-server' {
  import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
  import type { ApiClient } from 'mcp-server/api/client';
  export function createMcpServer(apiClient: ApiClient): McpServer;
}

declare module 'mcp-server/api/client' {
  export class ApiClient {
    constructor(baseUrl: string, apiKey: string);
  }
}
