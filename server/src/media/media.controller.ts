import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import * as fs from 'fs';
import * as fsPromises from 'fs/promises';
import * as path from 'path';
import { Readable } from 'stream';
import { CachedMediaEntry, MediaProxyCache } from './media-proxy-cache.helper';
import { MediaSeasonsService } from './media-seasons.service';

export interface UploadedBinaryFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.opus': 'audio/opus',
};

@ApiTags('media')
@Controller('media')
export class MediaController {
  private readonly proxyCache = new MediaProxyCache();

  constructor(private readonly mediaSeasons: MediaSeasonsService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload a binary file (multipart/form-data) to Lemon Media Hub' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        folderPath: { type: 'string' },
        caption: { type: 'string' },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'] },
        tags: { type: 'string', description: 'Comma-separated tags' },
      },
      required: ['file'],
    },
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  uploadMultipart(
    @UploadedFile() file: UploadedBinaryFile | undefined,
    @Body() body: Record<string, string | undefined>,
  ) {
    if (!file || !file.buffer || file.buffer.byteLength === 0) {
      throw new BadRequestException('Файл не передан или пуст.');
    }

    const tags = body?.tags
      ? body.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : undefined;

    return this.mediaSeasons.uploadMediaBuffer({
      buffer: file.buffer,
      filename: file.originalname || 'upload.png',
      mimeType: file.mimetype || 'application/octet-stream',
      caption: body?.caption?.trim() || undefined,
      prompt: body?.prompt?.trim() || undefined,
      visibility: body?.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      folderPath: body?.folderPath?.trim() || 'universe/characters',
      tags,
    });
  }

  @Get('local/:filename')
  @ApiOperation({ summary: 'Serve local disk fallback media file' })
  async serveLocalFallback(@Param('filename') filename: string, @Res() res: Response): Promise<void> {
    const filePath = this.mediaSeasons.getLocalMediaFilePath(filename);
    try {
      const stat = await fsPromises.stat(filePath);
      if (!stat.isFile()) {
        throw new NotFoundException('Media file not found');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      fs.createReadStream(filePath).pipe(res);
    } catch {
      throw new NotFoundException(`Local media '${filename}' not found`);
    }
  }

  @Get(':id/file')
  @ApiOperation({ summary: 'Proxy default media variant binary stream from Lemon Media Hub' })
  proxyDefaultFile(
    @Param('id') id: string,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('client') client: string | undefined,
    @Headers('range') range: string | undefined,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    return this.proxyMediaHubFile(id, undefined, { exp, sig, client }, range, ifNoneMatch, res);
  }

  @Get(':id/file/:variant')
  @ApiOperation({ summary: 'Proxy specific media variant binary stream from Lemon Media Hub' })
  proxyVariantFile(
    @Param('id') id: string,
    @Param('variant') variant: string,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('client') client: string | undefined,
    @Headers('range') range: string | undefined,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    return this.proxyMediaHubFile(id, variant, { exp, sig, client }, range, ifNoneMatch, res);
  }

  private writeCachedMediaResponse(
    res: Response,
    entry: CachedMediaEntry,
    ifNoneMatch: string | undefined,
    cacheStatus: 'HIT' | 'MISS',
  ): void {
    for (const [k, v] of Object.entries(entry.headers)) {
      res.setHeader(k, v);
    }
    res.setHeader('X-Media-Cache', cacheStatus);

    if (this.proxyCache.matchesIfNoneMatch(ifNoneMatch, entry.etag)) {
      res.status(304).end();
      return;
    }

    res.setHeader('Content-Length', String(entry.body.byteLength));
    res.status(entry.status).send(entry.body);
  }

  private async proxyMediaHubFile(
    id: string,
    variant: string | undefined,
    query: { exp?: string; sig?: string; client?: string },
    rangeHeader: string | undefined,
    ifNoneMatch: string | undefined,
    res: Response,
  ): Promise<void> {
    const cleanId = encodeURIComponent(id.trim());
    const suffix = variant
      ? `/api/media/${cleanId}/file/${encodeURIComponent(variant)}`
      : `/api/media/${cleanId}/file`;
    const params = new URLSearchParams();
    if (query.exp) params.set('exp', query.exp);
    if (query.sig) params.set('sig', query.sig);
    if (query.client) params.set('client', query.client);
    const qs = params.toString();
    const targetUrl = `${this.mediaSeasons.mediaHubUrl}${suffix}${qs ? `?${qs}` : ''}`;

    const isCacheableRequest = !rangeHeader && !query.sig && !query.exp;
    const cacheKey = `${cleanId}:${variant || 'default'}:${qs}`;

    if (isCacheableRequest) {
      const cached = this.proxyCache.get(cacheKey);
      if (cached) {
        this.writeCachedMediaResponse(res, cached, ifNoneMatch, 'HIT');
        return;
      }
    }

    const fetchWithRetry = async (url: string): Promise<globalThis.Response | undefined> => {
      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        try {
          let upstream = await fetch(url, {
            headers: {
              ...this.mediaSeasons.getMediaHubAuthHeaders(),
              ...(rangeHeader ? { Range: rangeHeader } : {}),
            },
            signal: ctrl.signal,
          });
          if (upstream.status === 401) {
            await this.mediaSeasons.ensureMediaHubAuth(true);
            upstream = await fetch(url, {
              headers: {
                ...this.mediaSeasons.getMediaHubAuthHeaders(),
                ...(rangeHeader ? { Range: rangeHeader } : {}),
              },
              signal: ctrl.signal,
            });
          }
          clearTimeout(timer);
          if (upstream.status >= 500 && upstream.status <= 504 && attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 150 * attempt));
            continue;
          }
          return upstream;
        } catch {
          clearTimeout(timer);
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 150 * attempt));
            continue;
          }
          return undefined;
        }
      }
      return undefined;
    };

    const fetchUpstream = async (): Promise<globalThis.Response | undefined> => {
      await this.mediaSeasons.ensureMediaHubAuth();
      let upstream = await fetchWithRetry(targetUrl);
      // Fallback: if /file/thumb transiently fails or returns 404/5xx, try /file/full
      if ((!upstream || !upstream.ok) && variant === 'thumb') {
        const fullUrl = `${this.mediaSeasons.mediaHubUrl}/api/media/${cleanId}/file/full${qs ? `?${qs}` : ''}`;
        const fallback = await fetchWithRetry(fullUrl);
        if (fallback && fallback.ok) {
          upstream = fallback;
        }
      }
      return upstream;
    };

    const forwardHeaders = [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
      'cache-control',
      'etag',
      'content-disposition',
    ];

    if (isCacheableRequest) {
      let passthroughUpstream: globalThis.Response | null = null;
      const entry = await this.proxyCache.coalesce(cacheKey, async () => {
        const upstream = await fetchUpstream();
        if (!upstream) return null;
        const contentLength = Number(upstream.headers.get('content-length') || '0');
        if (upstream.status !== 200 || (contentLength > 0 && contentLength > 512 * 1024)) {
          passthroughUpstream = upstream;
          return null;
        }
        const buffer = Buffer.from(await upstream.arrayBuffer());
        const headers: Record<string, string> = {};
        for (const h of forwardHeaders) {
          if (h === 'content-length') continue;
          const val = upstream.headers.get(h);
          if (val) headers[h] = val;
        }
        if (!headers['cache-control']) {
          headers['cache-control'] = 'public, max-age=31536000, immutable';
        }
        const stored = this.proxyCache.set(cacheKey, {
          status: upstream.status,
          body: buffer,
          headers,
          etag: headers['etag'],
        });
        return (
          (stored ? this.proxyCache.get(cacheKey) : null) || {
            status: upstream.status,
            body: buffer,
            headers,
            etag: headers['etag'] || '',
            cachedAt: Date.now(),
          }
        );
      });

      if (entry) {
        this.writeCachedMediaResponse(res, entry, ifNoneMatch, 'MISS');
        return;
      }
      if (passthroughUpstream) {
        await this.streamUpstreamResponse(passthroughUpstream, forwardHeaders, res);
        return;
      }
    }

    const upstream = await fetchUpstream();
    if (!upstream) {
      res.status(502).end();
      return;
    }
    await this.streamUpstreamResponse(upstream, forwardHeaders, res);
  }

  private async streamUpstreamResponse(
    upstream: globalThis.Response,
    forwardHeaders: string[],
    res: Response,
  ): Promise<void> {
    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status).send(await upstream.text());
      return;
    }

    for (const h of forwardHeaders) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }
    res.setHeader('X-Media-Cache', 'BYPASS');

    res.status(upstream.status);
    if (!upstream.body) {
      res.end();
      return;
    }
    Readable.fromWeb(upstream.body as any).pipe(res);
  }
}
