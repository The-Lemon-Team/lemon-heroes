import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { HeroNotificationDto } from '@lemon/heroes-sdk';
import * as crypto from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type { NotificationProvider } from './notification-bus.interface';
import type { CreateNotificationDto } from './notifications.dto';

const SEED_ANNOUNCEMENTS: HeroNotificationDto[] = [
  {
    id: 'notif-cyberpunk-avatars-2026-12',
    source: 'NATIVE',
    priority: 1,
    title: 'Визуальная вселенная CyberPunk: получите свой аватар',
    message:
      'Приглашаем персонажей поучаствовать в визуальной вселенной CyberPunk и получить свой новый аватар в совместной работе с Анси и Окацией!',
    badge: 'CyberPunk · Аватары',
    emoji: '⚡',
    actorId: 'actor-ansy',
    actorName: 'Анси (Ansy)',
    coActorId: 'actor-okatsiya',
    coActorName: 'Окация',
    ctaLabel: 'К героям и аватарам',
    ctaUrl: '/heroes',
    dateKey: '2026-12-11',
    time: '11:58',
    isPinned: true,
    tags: ['cyberpunk', 'avatars', 'ansy', 'okatsiya'],
    createdAt: '2026-12-11T08:58:00.000Z',
    expiresAt: null,
  },
  {
    id: 'notif-choose-your-tower-2026-12',
    source: 'NATIVE',
    priority: 1,
    title: 'Выберите свою Башню: первый переход от Эмитента — бесплатно (0%)',
    message:
      'Персонажи без закреплённой башни могут бесплатно выбрать Башню Огня, Воды, Земли или Воздуха. После заселения смена башни на другую сопровождается взносом 40% от остатка в казну прежней башни (опыт и достижения прошлых задач остаются за той башней, где они были выполнены).',
    badge: 'Башни · Расселение',
    emoji: '🏰',
    actorId: 'actor-antigravity-agent',
    actorName: 'AI Agents',
    coActorId: null,
    coActorName: null,
    ctaLabel: 'Выбрать Башню',
    ctaUrl: '/towers',
    dateKey: '2026-12-14',
    time: '17:00',
    isPinned: true,
    tags: ['towers', 'relocation', 'heroic-path', 'economy'],
    createdAt: '2026-12-14T17:00:00.000Z',
    expiresAt: null,
  },
];

@Injectable()
export class NativeNotificationsProvider implements NotificationProvider, OnModuleInit {
  private readonly logger = new Logger(NativeNotificationsProvider.name);
  readonly source = 'NATIVE' as const;
  readonly priority = 1;

  private schemaReady = false;
  private readonly memoryItems = new Map<string, HeroNotificationDto>(
    SEED_ANNOUNCEMENTS.map((item) => [item.id, structuredClone(item)]),
  );

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureTableAndSeed();
    } catch (err) {
      this.logger.warn(
        `Notifications DB init skipped (offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async ensureTableAndSeed(): Promise<void> {
    if (this.schemaReady) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS hero_notifications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        badge TEXT,
        emoji TEXT,
        actor_id TEXT,
        actor_name TEXT,
        co_actor_id TEXT,
        co_actor_name TEXT,
        cta_label TEXT,
        cta_url TEXT,
        board_slug TEXT,
        board_note_id TEXT,
        date_key TEXT,
        time TEXT,
        is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        expires_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_hero_notifications_created ON hero_notifications(created_at DESC);
    `);

    for (const seed of SEED_ANNOUNCEMENTS) {
      await this.db.query(
        `
          INSERT INTO hero_notifications (
            id, title, message, badge, emoji, actor_id, actor_name, co_actor_id, co_actor_name,
            cta_label, cta_url, date_key, time, is_pinned, tags, expires_at, created_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9,
            $10, $11, $12, $13, $14, $15, $16, $17
          )
          ON CONFLICT (id) DO NOTHING
        `,
        [
          seed.id,
          seed.title,
          seed.message,
          seed.badge ?? null,
          seed.emoji ?? null,
          seed.actorId ?? null,
          seed.actorName ?? null,
          seed.coActorId ?? null,
          seed.coActorName ?? null,
          seed.ctaLabel ?? null,
          seed.ctaUrl ?? null,
          seed.dateKey ?? null,
          seed.time ?? null,
          Boolean(seed.isPinned),
          seed.tags ?? [],
          seed.expiresAt ?? null,
          seed.createdAt,
        ],
      );
    }
    this.schemaReady = true;
  }

  async listNotifications(limit = 30): Promise<HeroNotificationDto[]> {
    try {
      await this.ensureTableAndSeed();
      const { rows } = await this.db.query(
        `
          SELECT
            id, title, message, badge, emoji,
            actor_id AS "actorId", actor_name AS "actorName",
            co_actor_id AS "coActorId", co_actor_name AS "coActorName",
            cta_label AS "ctaLabel", cta_url AS "ctaUrl",
            board_slug AS "boardSlug", board_note_id AS "boardNoteId",
            date_key AS "dateKey", time,
            is_pinned AS "isPinned", COALESCE(tags, '{}'::text[]) AS tags,
            expires_at AS "expiresAt", created_at AS "createdAt"
          FROM hero_notifications
          WHERE expires_at IS NULL OR expires_at > NOW()
          ORDER BY is_pinned DESC, created_at DESC
          LIMIT $1
        `,
        [limit],
      );
      return rows.map((row) => ({
        id: String(row.id),
        source: 'NATIVE',
        priority: this.priority,
        title: String(row.title),
        message: String(row.message),
        badge: row.badge ?? null,
        emoji: row.emoji ?? null,
        actorId: row.actorId ?? null,
        actorName: row.actorName ?? null,
        coActorId: row.coActorId ?? null,
        coActorName: row.coActorName ?? null,
        ctaLabel: row.ctaLabel ?? null,
        ctaUrl: row.ctaUrl ?? null,
        boardSlug: row.boardSlug ?? null,
        boardNoteId: row.boardNoteId ?? null,
        dateKey: row.dateKey ?? null,
        time: row.time ?? null,
        isPinned: Boolean(row.isPinned),
        tags: Array.isArray(row.tags) ? row.tags : [],
        createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
        expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
      }));
    } catch {
      const nowMs = Date.now();
      return Array.from(this.memoryItems.values())
        .filter((item) => !item.expiresAt || Date.parse(item.expiresAt) > nowMs)
        .slice(0, limit);
    }
  }

  async createNotification(
    dto: CreateNotificationDto,
    boardRef?: { boardSlug?: string | null; boardNoteId?: string | null },
  ): Promise<HeroNotificationDto> {
    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10);
    const time = now.toISOString().slice(11, 16);
    const record: HeroNotificationDto = {
      id: `notif-${crypto.randomUUID().slice(0, 12)}`,
      source: 'NATIVE',
      priority: this.priority,
      title: dto.title.trim(),
      message: dto.message.trim(),
      badge: dto.badge?.trim() || null,
      emoji: dto.emoji?.trim() || '📣',
      actorId: dto.actorId?.trim() || null,
      actorName: dto.actorName?.trim() || null,
      coActorId: dto.coActorId?.trim() || null,
      coActorName: dto.coActorName?.trim() || null,
      ctaLabel: dto.ctaLabel?.trim() || null,
      ctaUrl: dto.ctaUrl?.trim() || null,
      boardSlug: boardRef?.boardSlug ?? null,
      boardNoteId: boardRef?.boardNoteId ?? null,
      dateKey,
      time,
      isPinned: Boolean(dto.isPinned),
      tags: (dto.tags ?? []).map((t) => t.trim()).filter(Boolean),
      createdAt: now.toISOString(),
      expiresAt: dto.expiresAt || null,
    };

    this.memoryItems.set(record.id, record);
    try {
      await this.ensureTableAndSeed();
      await this.db.query(
        `
          INSERT INTO hero_notifications (
            id, title, message, badge, emoji, actor_id, actor_name, co_actor_id, co_actor_name,
            cta_label, cta_url, board_slug, board_note_id, date_key, time, is_pinned, tags, expires_at, created_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9,
            $10, $11, $12, $13, $14, $15, $16, $17, $18, $19
          )
        `,
        [
          record.id,
          record.title,
          record.message,
          record.badge,
          record.emoji,
          record.actorId,
          record.actorName,
          record.coActorId,
          record.coActorName,
          record.ctaLabel,
          record.ctaUrl,
          record.boardSlug,
          record.boardNoteId,
          record.dateKey,
          record.time,
          record.isPinned,
          record.tags ?? [],
          record.expiresAt,
          record.createdAt,
        ],
      );
    } catch {
      // Memory fallback already holds the item offline
    }

    return record;
  }
}
