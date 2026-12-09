import crypto from 'node:crypto';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { HeroStackBusEnvelopeDto } from '@lemon/heroes-sdk';
import { Observable, Subject, filter } from 'rxjs';
import { DatabaseService } from '../database/database.service';

export interface PublishBusEventInput<TPayload = Record<string, unknown>> {
  projectSlug?: string;
  domain: string;
  event: string;
  sourceApp?: string;
  correlationId?: string;
  dedupKey?: string;
  tags?: string[];
  payload: TPayload;
}

export interface ListBusEventsQuery {
  topicPattern?: string;
  domain?: string;
  tag?: string;
  limit?: number;
}

function sanitizeToken(raw: string | undefined, fallback = 'event'): string {
  const clean = (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || fallback;
}

export function matchesStackTopicPattern(pattern: string, topic: string): boolean {
  const p = (pattern ?? '').trim().toLowerCase();
  const t = (topic ?? '').trim().toLowerCase();
  if (!p || !t) return false;
  if (p === '>' || p === t) return true;

  const pTokens = p.split('.').filter(Boolean);
  const tTokens = t.split('.').filter(Boolean);

  for (let i = 0; i < pTokens.length; i++) {
    const pt = pTokens[i];
    if (pt === '>') return i < tTokens.length;
    if (i >= tTokens.length) return false;
    if (pt !== '*' && pt !== tTokens[i]) return false;
  }
  return pTokens.length === tTokens.length;
}

@Injectable()
export class HeroesBusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HeroesBusService.name);
  private readonly subject = new Subject<HeroStackBusEnvelopeDto<any>>();
  private readonly memoryRing: HeroStackBusEnvelopeDto<any>[] = [];
  private readonly seenDedupKeys = new Set<string>();
  private seqCounter = 0;
  private totalPublished = 0;
  private natsConn: any = null;
  private natsJetStream: any = null;
  private natsDriver: 'nats' | 'memory' = 'memory';

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    await this.tryConnectOptionalNats();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.natsConn) {
      await this.natsConn.drain?.().catch(() => this.natsConn?.close?.().catch(() => undefined));
      this.natsConn = null;
      this.natsJetStream = null;
    }
  }

  private async tryConnectOptionalNats(): Promise<void> {
    const driver = (process.env.LEMON_BUS_DRIVER || 'auto').trim().toLowerCase();
    const natsUrl = process.env.NATS_URL?.trim();
    if (driver === 'memory' || !natsUrl) return;

    try {
      // Optional runtime-only NATS dependency (never fails build if nats package is absent)
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const nats = require('nats');
      this.natsConn = await nats.connect({
        servers: natsUrl,
        timeout: 2500,
        maxReconnectAttempts: -1,
        reconnectTimeWait: 2000,
        name: 'lemon-heroes',
      });
      this.natsJetStream = this.natsConn.jetstream();
      this.natsDriver = 'nats';
      this.logger.log(`HeroesBusService connected to NATS JetStream (${natsUrl})`);

      const codec = nats.JSONCodec();
      const sub = this.natsConn.subscribe('lemon.lemon-space.>');
      void (async () => {
        for await (const msg of sub) {
          try {
            const decoded = codec.decode(msg.data) as Record<string, unknown>;
            await this.ingestExternal(decoded);
          } catch (err) {
            this.logger.debug(`NATS space message skipped: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      })();
    } catch (err) {
      this.natsDriver = 'memory';
      this.logger.debug(
        `NATS optional bridge not active (${natsUrl}): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private recordDedup(dedupKey?: string): boolean {
    if (!dedupKey) return false;
    if (this.seenDedupKeys.has(dedupKey)) return true;
    this.seenDedupKeys.add(dedupKey);
    if (this.seenDedupKeys.size > 2000) {
      const oldest = this.seenDedupKeys.values().next().value;
      if (oldest) this.seenDedupKeys.delete(oldest);
    }
    return false;
  }

  async publish<TPayload = Record<string, unknown>>(
    input: PublishBusEventInput<TPayload>,
  ): Promise<HeroStackBusEnvelopeDto<TPayload>> {
    const projectSlug = sanitizeToken(input.projectSlug || 'lemon-heroes', 'lemon-heroes');
    const domain = sanitizeToken(input.domain, 'domain');
    const event = sanitizeToken(input.event, 'event');
    const topic = `lemon.${projectSlug}.${domain}.${event}`;

    const envelope: HeroStackBusEnvelopeDto<TPayload> = {
      eventId: `hev-${crypto.randomUUID().slice(0, 12)}`,
      seq: ++this.seqCounter,
      topic,
      projectSlug,
      domain,
      event,
      sourceApp: input.sourceApp || projectSlug,
      timestamp: new Date().toISOString(),
      ...(input.correlationId ? { correlationId: input.correlationId } : {}),
      ...(input.dedupKey ? { dedupKey: input.dedupKey } : {}),
      tags: Array.from(
        new Set((input.tags ?? []).map((t) => String(t).trim().toLowerCase()).filter(Boolean)),
      ),
      payload: input.payload,
    };

    if (this.recordDedup(envelope.dedupKey)) {
      return envelope;
    }

    return this.commitEnvelope(envelope, true);
  }

  /**
   * Accepts either a StackBusEnvelope (`lemon.lemon-space.*`), a `lemon-space` DomainEvent
   * (`{ type, data, seq?, at? }`), or a shorthand event object, normalizes and dispatches it.
   */
  async ingestExternal(raw: Record<string, any>): Promise<HeroStackBusEnvelopeDto<Record<string, unknown>>> {
    const normalized = this.normalizeExternalEvent(raw);
    if (this.recordDedup(normalized.dedupKey)) {
      return normalized;
    }
    return this.commitEnvelope(normalized, false);
  }

  private normalizeExternalEvent(raw: Record<string, any>): HeroStackBusEnvelopeDto<Record<string, unknown>> {
    if (typeof raw.topic === 'string' && raw.topic.startsWith('lemon.')) {
      const parts = raw.topic.split('.').filter(Boolean);
      const projectSlug = sanitizeToken(raw.projectSlug || parts[1] || 'lemon-space', 'lemon-space');
      const domain = sanitizeToken(raw.domain || parts[2] || 'world', 'world');
      const event = sanitizeToken(raw.event || parts.slice(3).join('.') || 'event', 'event');
      const eventId = String(raw.eventId || `ext-${crypto.randomUUID().slice(0, 12)}`);
      return {
        eventId,
        seq: Number(raw.seq ?? ++this.seqCounter),
        topic: `lemon.${projectSlug}.${domain}.${event}`,
        projectSlug,
        domain,
        event,
        sourceApp: String(raw.sourceApp || projectSlug),
        timestamp: typeof raw.timestamp === 'string' ? raw.timestamp : new Date().toISOString(),
        ...(raw.correlationId ? { correlationId: String(raw.correlationId) } : {}),
        dedupKey: raw.dedupKey ? String(raw.dedupKey) : `${projectSlug}:${eventId}`,
        tags: Array.isArray(raw.tags)
          ? Array.from(new Set(raw.tags.map((t: unknown) => String(t).toLowerCase()).filter(Boolean)))
          : [],
        payload: (raw.payload && typeof raw.payload === 'object' ? raw.payload : {}) as Record<string, unknown>,
      };
    }

    // Support raw `lemon-space` DomainEvent `{ type, data, seq?, at? }`
    if (typeof raw.type === 'string' && raw.data && typeof raw.data === 'object') {
      const spaceMapped = this.mapRawSpaceDomainEvent(raw.type, raw.data, raw.seq, raw.at);
      return spaceMapped;
    }

    const projectSlug = sanitizeToken(raw.projectSlug || 'lemon-space', 'lemon-space');
    const domain = sanitizeToken(raw.domain || 'world', 'world');
    const event = sanitizeToken(raw.event || 'updated', 'updated');
    const eventId = String(raw.eventId || `ext-${crypto.randomUUID().slice(0, 12)}`);
    return {
      eventId,
      seq: ++this.seqCounter,
      topic: `lemon.${projectSlug}.${domain}.${event}`,
      projectSlug,
      domain,
      event,
      sourceApp: String(raw.sourceApp || projectSlug),
      timestamp: typeof raw.timestamp === 'string' ? raw.timestamp : new Date().toISOString(),
      dedupKey: raw.dedupKey ? String(raw.dedupKey) : `${projectSlug}:${eventId}`,
      tags: Array.isArray(raw.tags) ? raw.tags.map((t: unknown) => String(t).toLowerCase()) : [],
      payload: (raw.payload && typeof raw.payload === 'object' ? raw.payload : raw) as Record<string, unknown>,
    };
  }

  private mapRawSpaceDomainEvent(
    rawType: string,
    data: Record<string, any>,
    seq?: number,
    at?: number,
  ): HeroStackBusEnvelopeDto<Record<string, unknown>> {
    const type = rawType.trim().toUpperCase();
    let domain = 'world';
    let event = type.toLowerCase();

    if (type === 'PARTICIPANT_JOINED' || (type === 'STATION_RESIDENT_TOGGLED' && data.action === 'JOIN')) {
      domain = 'tower';
      event = 'joined';
    } else if (type === 'PARTICIPANT_LEFT' || (type === 'STATION_RESIDENT_TOGGLED' && data.action === 'LEAVE')) {
      domain = 'tower';
      event = 'left';
    } else if (type === 'WAYPOINT_CREATED') {
      domain = 'waypoint';
      event = 'created';
    } else if (type === 'WAYPOINT_STAGE_SET') {
      domain = 'waypoint';
      event = 'stage_changed';
    } else if (type === 'WAYPOINT_APPROVAL_ADDED') {
      domain = 'waypoint';
      event = 'approved';
    } else if (type === 'WAYPOINT_GRADUATED_TO_STATION') {
      domain = 'waypoint';
      event = 'graduated';
    } else if (type === 'ASSIGNMENT_VERIFIED' || type === 'PROJECT_COMPLETED') {
      domain = 'task';
      event = 'completed';
    } else if (type === 'HALL_OF_FAME_RECORDED') {
      domain = 'achievement';
      event = 'recorded';
    }

    const eventId = seq ? `space-seq-${seq}` : `space-${crypto.randomUUID().slice(0, 12)}`;
    return {
      eventId,
      seq: Number(seq ?? ++this.seqCounter),
      topic: `lemon.lemon-space.${domain}.${event}`,
      projectSlug: 'lemon-space',
      domain,
      event,
      sourceApp: 'lemon-space',
      timestamp: typeof at === 'number' ? new Date(at).toISOString() : new Date().toISOString(),
      dedupKey: `lemon-space:${type}:${eventId}`,
      tags: ['lemon-space', domain, event],
      payload: data,
    };
  }

  private async commitEnvelope<TPayload>(
    envelope: HeroStackBusEnvelopeDto<TPayload>,
    publishToNats: boolean,
  ): Promise<HeroStackBusEnvelopeDto<TPayload>> {
    this.totalPublished += 1;
    this.memoryRing.unshift(envelope);
    if (this.memoryRing.length > 500) {
      this.memoryRing.length = 500;
    }

    // Emit synchronously so in-process projections (e.g. FeedProjectorService) run immediately
    this.subject.next(envelope);

    try {
      await this.db.query(
        `
          INSERT INTO hero_bus_events (
            id, topic, project_slug, domain, event, source_app,
            correlation_id, dedup_key, tags, payload, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::timestamptz)
          ON CONFLICT (dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING
        `,
        [
          envelope.eventId,
          envelope.topic,
          envelope.projectSlug,
          envelope.domain,
          envelope.event,
          envelope.sourceApp,
          envelope.correlationId ?? null,
          envelope.dedupKey ?? null,
          envelope.tags ?? [],
          JSON.stringify(envelope.payload ?? {}),
          envelope.timestamp,
        ],
      );
    } catch {
      // DB offline fallback: already stored in memoryRing
    }

    if (publishToNats && this.natsJetStream) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const nats = require('nats');
        const codec = nats.JSONCodec();
        await this.natsJetStream.publish(
          envelope.topic,
          codec.encode(envelope),
          envelope.dedupKey ? { msgID: envelope.dedupKey } : undefined,
        );
      } catch (err) {
        this.logger.debug(`NATS publish skipped: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return envelope;
  }

  events$(topicPattern?: string, tag?: string): Observable<HeroStackBusEnvelopeDto<any>> {
    const cleanPattern = topicPattern?.trim();
    const cleanTag = tag?.trim().toLowerCase();
    return this.subject.asObservable().pipe(
      filter((env) => !cleanPattern || matchesStackTopicPattern(cleanPattern, env.topic)),
      filter((env) => !cleanTag || (env.tags ?? []).includes(cleanTag)),
    );
  }

  async listEvents(query: ListBusEventsQuery = {}): Promise<HeroStackBusEnvelopeDto<any>[]> {
    let items: HeroStackBusEnvelopeDto<any>[];
    try {
      const { rows } = await this.db.query<any>(
        `
          SELECT
            id AS "eventId",
            seq,
            topic,
            project_slug AS "projectSlug",
            domain,
            event,
            source_app AS "sourceApp",
            correlation_id AS "correlationId",
            dedup_key AS "dedupKey",
            COALESCE(tags, '{}'::text[]) AS tags,
            COALESCE(payload, '{}'::jsonb) AS payload,
            created_at AS timestamp
          FROM hero_bus_events
          ORDER BY created_at DESC
          LIMIT 250
        `,
      );
      items =
        rows.length > 0
          ? rows.map((r) => ({
              ...r,
              seq: Number(r.seq ?? 0),
              tags: Array.isArray(r.tags) ? r.tags : [],
              timestamp: new Date(r.timestamp).toISOString(),
            }))
          : [...this.memoryRing];
    } catch {
      items = [...this.memoryRing];
    }

    const pattern = query.topicPattern?.trim();
    const domain = query.domain?.trim().toLowerCase();
    const tag = query.tag?.trim().toLowerCase();
    const limit = Math.min(200, Math.max(1, Number(query.limit ?? 50)));

    return items
      .filter((item) => {
        if (pattern && !matchesStackTopicPattern(pattern, item.topic)) return false;
        if (domain && item.domain.toLowerCase() !== domain) return false;
        if (tag && !(item.tags ?? []).includes(tag)) return false;
        return true;
      })
      .slice(0, limit);
  }

  getStatus() {
    const topics = Array.from(new Set(this.memoryRing.map((e) => e.topic))).slice(0, 30);
    return {
      driver: this.natsDriver,
      connected: this.natsDriver === 'nats',
      streamName: process.env.LEMON_STACK_BUS_STREAM || 'LEMON_STACK_BUS',
      totalPublished: this.totalPublished,
      bufferedCount: this.memoryRing.length,
      topics,
    };
  }
}
