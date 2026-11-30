import { Body, Controller, Delete, Get, Headers, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth-context.middleware';
import { JsonRpcRequest, JsonRpcResponse, McpService } from './mcp.service';

const DEFAULT_AGENT_PROFILE_ID = '2a4b7c80-812d-4e2e-9e63-7d4f5a41e41c';

@ApiExcludeController()
@Controller('mcp')
export class McpController {
  constructor(private readonly mcpService: McpService) {}

  @Post()
  async handlePost(
    @Body() payload: JsonRpcRequest | JsonRpcRequest[],
    @Headers('mcp-session-id') sessionIdHeader: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const isBatch = Array.isArray(payload);
    const requests = isBatch ? payload : [payload];
    const hasInitialize = requests.some((item) => item?.method === 'initialize');
    const sessionId =
      sessionIdHeader?.trim() || (hasInitialize ? this.mcpService.createSessionId() : undefined);

    const caller = {
      profileId: req.authProfile?.id || DEFAULT_AGENT_PROFILE_ID,
      isAdmin: Boolean(req.authProfile?.isAdmin),
    };

    if (sessionId) {
      res.setHeader('Mcp-Session-Id', sessionId);
    }

    const responses: JsonRpcResponse[] = [];
    for (const item of requests) {
      const response = await this.mcpService.handleJsonRpc(item, caller);
      if (response !== null) responses.push(response);
    }

    if (responses.length === 0) {
      return res.status(202).send();
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(200).json(isBatch ? responses : responses[0]);
  }

  @Get()
  handleGet(@Headers('accept') acceptHeader: string | undefined, @Res() res: Response) {
    if (acceptHeader && acceptHeader.includes('text/event-stream')) {
      res.setHeader('Allow', 'POST, DELETE');
      return res.status(405).json({
        error: 'Server-initiated SSE stream is not enabled; use POST /mcp for JSON-RPC.',
      });
    }
    return res.status(200).json(this.mcpService.getSyncStatus());
  }

  @Delete()
  handleDelete(@Res() res: Response) {
    return res.status(200).json({ ok: true });
  }
}
