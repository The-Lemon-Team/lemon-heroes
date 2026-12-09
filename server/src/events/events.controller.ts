import { Body, Controller, Get, Post, Query, Sse, MessageEvent } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Observable, map } from 'rxjs';
import { HeroesBusService } from './heroes-bus.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly bus: HeroesBusService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get Lemon Heroes Event Bus status and active topics' })
  getStatus() {
    return this.bus.getStatus();
  }

  @Get()
  @ApiOperation({ summary: 'List recent event bus envelopes (supports NATS-style wildcards)' })
  @ApiQuery({ name: 'topicPattern', required: false, example: 'lemon.lemon-heroes.>' })
  @ApiQuery({ name: 'domain', required: false })
  @ApiQuery({ name: 'tag', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  listEvents(
    @Query('topicPattern') topicPattern?: string,
    @Query('domain') domain?: string,
    @Query('tag') tag?: string,
    @Query('limit') limit?: string,
  ) {
    return this.bus.listEvents({
      topicPattern,
      domain,
      tag,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Sse('stream')
  @ApiOperation({ summary: 'Subscribe to live event bus stream over SSE' })
  @ApiQuery({ name: 'topicPattern', required: false })
  @ApiQuery({ name: 'tag', required: false })
  stream(
    @Query('topicPattern') topicPattern?: string,
    @Query('tag') tag?: string,
  ): Observable<MessageEvent> {
    return this.bus.events$(topicPattern, tag).pipe(
      map((envelope) => ({
        id: envelope.eventId,
        type: envelope.topic,
        data: envelope,
      })),
    );
  }

  @Post('ingest')
  @ApiOperation({ summary: 'Ingest an external StackBus or Lemon Space event into Lemon Heroes bus & feed' })
  @ApiBody({ schema: { type: 'object', additionalProperties: true } })
  ingest(@Body() body: Record<string, unknown>) {
    return this.bus.ingestExternal(body);
  }
}
