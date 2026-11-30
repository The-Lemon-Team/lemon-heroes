#!/usr/bin/env node
import crypto from 'node:crypto';
import * as http from 'node:http';
import { HEROES_MCP_TOOLS } from './heroes-mcp.contract';
import {
  createHttpHeroesMcpBackend,
  handleStdioRequest,
  McpHttpRequestAuth,
} from './heroes-mcp.stdio';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, x-api-key, x-admin-token, x-profile-id, Mcp-Session-Id, Accept',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

function firstHeader(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0]?.trim() || undefined;
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function extractAuth(req: http.IncomingMessage): McpHttpRequestAuth {
  return {
    authorization: firstHeader(req.headers['authorization']),
    apiKey: firstHeader(req.headers['x-api-key']),
    adminToken: firstHeader(req.headers['x-admin-token']),
    profileId: firstHeader(req.headers['x-profile-id']),
  };
}

function writeJson(
  res: http.ServerResponse,
  statusCode: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): void {
  res.writeHead(statusCode, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function createHeroesMcpHttpServer(): http.Server {
  const apiUrl = process.env.HEROES_API_URL || 'http://127.0.0.1:3050/api';

  return http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }

    if ((urlPath === '/' || urlPath === '/health') && method === 'GET') {
      writeJson(res, 200, {
        status: 'ok',
        service: 'lemon-heroes-mcp',
        version: '0.1.0',
        transport: 'streamable-http',
        toolsCount: HEROES_MCP_TOOLS.length,
        mcpEndpoint: '/mcp',
      });
      return;
    }

    if (urlPath === '/mcp') {
      if (method === 'GET') {
        writeJson(res, 200, {
          service: 'lemon-heroes-mcp',
          toolsCount: HEROES_MCP_TOOLS.length,
        });
        return;
      }
      if (method === 'DELETE') {
        writeJson(res, 200, { ok: true });
        return;
      }
      if (method === 'POST') {
        try {
          const payload = await readJsonBody(req);
          const isBatch = Array.isArray(payload);
          const requests = isBatch ? payload : [payload];
          const sessionId =
            firstHeader(req.headers['mcp-session-id']) || `lh_mcp_${crypto.randomUUID()}`;
          const backend = createHttpHeroesMcpBackend(apiUrl, extractAuth(req));

          const responses: any[] = [];
          for (const item of requests) {
            const reply = await handleStdioRequest(backend, item);
            if (reply !== null) responses.push(reply);
          }

          if (responses.length === 0) {
            res.writeHead(202, { ...CORS_HEADERS, 'Mcp-Session-Id': sessionId });
            res.end();
            return;
          }

          writeJson(res, 200, isBatch ? responses : responses[0], {
            'Mcp-Session-Id': sessionId,
          });
          return;
        } catch (err) {
          writeJson(res, 400, {
            error: err instanceof Error ? err.message : 'Invalid JSON-RPC payload',
          });
          return;
        }
      }
    }

    writeJson(res, 404, { error: 'Not Found' });
  });
}

if (require.main === module) {
  const port = Number(process.env.MCP_PORT || 4350);
  const server = createHeroesMcpHttpServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`🦸 Lemon Heroes MCP HTTP server listening on http://0.0.0.0:${port}/mcp`);
  });
}
