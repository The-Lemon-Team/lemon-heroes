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
    @Res() res: Response,
  ): Promise<void> {
    return this.proxyMediaHubFile(id, undefined, { exp, sig, client }, range, res);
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
    @Res() res: Response,
  ): Promise<void> {
    return this.proxyMediaHubFile(id, variant, { exp, sig, client }, range, res);
  }

  private async proxyMediaHubFile(
    id: string,
    variant: string | undefined,
    query: { exp?: string; sig?: string; client?: string },
    rangeHeader: string | undefined,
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

    await this.mediaSeasons.ensureMediaHubAuth();
    const requestUpstream = () =>
      fetch(targetUrl, {
        headers: {
          ...this.mediaSeasons.getMediaHubAuthHeaders(),
          ...(rangeHeader ? { Range: rangeHeader } : {}),
        },
      });

    let upstream = await requestUpstream();
    if (upstream.status === 401) {
      await this.mediaSeasons.ensureMediaHubAuth(true);
      upstream = await requestUpstream();
    }

    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status).send(await upstream.text());
      return;
    }

    const forwardHeaders = [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
      'cache-control',
      'etag',
      'content-disposition',
    ];
    for (const h of forwardHeaders) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    res.status(upstream.status);
    if (!upstream.body) {
      res.end();
      return;
    }
    Readable.fromWeb(upstream.body as any).pipe(res);
  }
}
