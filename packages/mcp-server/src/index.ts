import 'dotenv/config';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ApiClient } from './apiClient.js';
import { createMcpServer } from './server.js';

const API_URL = process.env.API_URL || 'http://localhost:3001';
const API_KEY = process.env.MCP_API_KEY;

if (!API_KEY) {
  console.error('MCP_API_KEY environment variable is required');
  process.exit(1);
}

const client = new ApiClient(API_URL, API_KEY);
const server = createMcpServer(client);

const transport = new StdioServerTransport();
await server.connect(transport);
