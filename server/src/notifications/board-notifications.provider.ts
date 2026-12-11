import { Injectable, Logger } from '@nestjs/common';
import type { HeroNotificationDto } from '@lemon/heroes-sdk';
import type { NotificationProvider } from './notification-bus.interface';

interface BoardNotePayload {
  id: string;
  boardId?: string;
  title?: string | null;
  content?: string | null;
  moodEmoji?: string | null;
  statusEmoji?: string | null;
  dateKey?: string | null;
  time?: string | null;
  actorId?: string | null;
  actorName?: string | null;
  subActorId?: string | null;
  subActorName?: string | null;
  linkTitle?: string | null;
  linkUrl?: string | null;
  isPinned?: boolean;
  tags?: string[];
  createdAt?: string;
  occurredAt?: string | null;
}

const DEFAULT_AGENT_PROFILE_ID = 'a7e49c10-9100-4b22-a811-9000a6e17001';
const CACHE_TTL_MS = 20_000;

@Injectable()
export class BoardNotificationsProvider implements NotificationProvider {
  private readonly logger = new Logger(BoardNotificationsProvider.name);
  readonly source = 'BOARD' as const;
  readonly priority = 2;

  readonly boardsApiUrl = (process.env.LEMON_BOARDS_URL || 'http://100.72.50.18:3060').replace(
    /\/+$/,
    '',
  );
  readonly boardsWebUrl = (
    process.env.LEMON_BOARDS_WEB_URL || 'http://192.168.1.100:4260'
  ).replace(/\/+$/, '');
  readonly boardSlug = (
    process.env.LEMON_HEROES_NOTIFICATIONS_BOARD_SLUG || 'lemon-heroes-notifications'
  ).trim();

  private cachedItems: HeroNotificationDto[] | null = null;
  private cachedAt = 0;

  get boardWebUrl(): string {
    return `${this.boardsWebUrl}/boards/${encodeURIComponent(this.boardSlug)}`;
  }

  async listNotifications(limit = 30): Promise<HeroNotificationDto[]> {
    const now = Date.now();
    if (this.cachedItems && now - this.cachedAt < CACHE_TTL_MS) {
      return this.cachedItems.slice(0, limit);
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(
        `${this.boardsApiUrl}/api/boards/${encodeURIComponent(this.boardSlug)}/notes?sort=recent&limit=${encodeURIComponent(String(limit))}`,
        {
          headers: {
            'x-profile-id': DEFAULT_AGENT_PROFILE_ID,
            'x-profile-name': 'Antigravity Agent',
            'x-profile-type': 'AGENT',
            'x-mcp-client': 'true',
          },
          signal: controller.signal,
        },
      );
      clearTimeout(timer);

      if (!res.ok) {
        return this.cachedItems?.slice(0, limit) ?? [];
      }

      const raw = (await res.json()) as BoardNotePayload[];
      const mapped = (Array.isArray(raw) ? raw : []).map((note) => this.mapBoardNote(note));
      this.cachedItems = mapped;
      this.cachedAt = now;
      return mapped.slice(0, limit);
    } catch (err) {
      this.logger.debug(
        `Board notifications fetch skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
      return this.cachedItems?.slice(0, limit) ?? [];
    }
  }

  async publishNotificationNote(input: {
    title: string;
    message: string;
    emoji?: string | null;
    actorId?: string | null;
    coActorId?: string | null;
    coActorName?: string | null;
    ctaLabel?: string | null;
    ctaUrl?: string | null;
    isPinned?: boolean;
    tags?: string[];
  }): Promise<{ boardSlug: string; boardNoteId: string } | null> {
    try {
      const now = new Date();
      const dateKey = now.toISOString().slice(0, 10);
      const time = now.toISOString().slice(11, 16);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(
        `${this.boardsApiUrl}/api/boards/${encodeURIComponent(this.boardSlug)}/notes`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-profile-id': DEFAULT_AGENT_PROFILE_ID,
            'x-profile-name': 'Antigravity Agent',
            'x-profile-type': 'AGENT',
            'x-mcp-client': 'true',
          },
          body: JSON.stringify({
            title: input.title,
            content: input.message,
            style: 'MESSAGE',
            semanticType: 'action',
            moodEmoji: input.emoji || '📣',
            statusEmoji: input.emoji || '📣',
            accentColor: 'lemon',
            dateKey,
            time,
            actorId: input.actorId || 'actor-ansy',
            subActorId: input.coActorId || undefined,
            subActorName: input.coActorName || undefined,
            linkTitle: input.ctaLabel || undefined,
            linkUrl: input.ctaUrl || undefined,
            isPinned: Boolean(input.isPinned),
            tags: Array.from(new Set(['notification', 'lemon-heroes', ...(input.tags ?? [])])),
          }),
          signal: controller.signal,
        },
      );
      clearTimeout(timer);
      if (!res.ok) return null;
      const created = (await res.json()) as { id?: string };
      this.cachedAt = 0; // Invalidate cache so new note appears immediately
      return created?.id ? { boardSlug: this.boardSlug, boardNoteId: created.id } : null;
    } catch {
      return null;
    }
  }

  private mapBoardNote(note: BoardNotePayload): HeroNotificationDto {
    return {
      id: `board:${note.id}`,
      source: 'BOARD',
      priority: this.priority,
      title: note.title?.trim() || 'Заметка на Board',
      message: note.content?.trim() || '',
      badge: note.dateKey ? `Board · ${note.dateKey}` : 'Board',
      emoji: note.statusEmoji || note.moodEmoji || '📌',
      actorId: note.actorId ?? null,
      actorName: note.actorName ?? null,
      coActorId: note.subActorId ?? null,
      coActorName: note.subActorName ?? null,
      ctaLabel: note.linkTitle ?? 'Открыть Board',
      ctaUrl: note.linkUrl ?? this.boardWebUrl,
      boardSlug: this.boardSlug,
      boardNoteId: note.id,
      dateKey: note.dateKey ?? null,
      time: note.time ?? null,
      isPinned: Boolean(note.isPinned),
      tags: Array.isArray(note.tags) ? note.tags : [],
      createdAt: note.occurredAt || note.createdAt || new Date().toISOString(),
      expiresAt: null,
    };
  }
}
