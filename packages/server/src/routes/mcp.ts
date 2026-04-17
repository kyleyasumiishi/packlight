import { Router } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { ApiClient } from 'mcp-server/api/client';
import { createMcpServer } from 'mcp-server';
import { requireApiKey } from '../middleware/apiKeyAuth.js';

const router = Router();

// MCP routes require API key auth (header or query param)
router.use(requireApiKey);

// POST /mcp — Streamable HTTP transport (stateless, per-request server)
router.post('/', async (req, res) => {
  const apiUrl = `http://localhost:${process.env.PORT || 3001}`;
  const rawKey = extractRawKey(req);
  const client = new ApiClient(apiUrl, rawKey);
  const server = createMcpServer(client);

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
  });

  await server.connect(transport);

  await transport.handleRequest(req, res, req.body);

  // Clean up after request is complete
  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });
});

// GET and DELETE return 405
router.get('/', (_req, res) => {
  res.status(405).json({ error: 'Method not allowed. Use POST for MCP requests.' });
});

router.delete('/', (_req, res) => {
  res.status(405).json({ error: 'Method not allowed. Use POST for MCP requests.' });
});

function extractRawKey(req: { headers: Record<string, string | string[] | undefined>; query: Record<string, unknown> }): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return (req.query.key as string) || '';
}

export { router as mcpRouter };
