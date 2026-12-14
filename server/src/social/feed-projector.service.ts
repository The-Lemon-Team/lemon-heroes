import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type {
  ArenaTower,
  HeroMediaAttachmentDto,
  HeroStackBusEnvelopeDto,
} from '@lemon/heroes-sdk';
import { Subscription } from 'rxjs';
import { HeroesBusService } from '../events/heroes-bus.service';
import { SocialService } from './social.service';

const AUDIO_EXT_RE = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)(\?.*)?$/i;

function isAudioAttachment(att: { mimeType?: string | null; url?: string; filename?: string | null }): boolean {
  const mime = (att.mimeType || '').toLowerCase();
  if (mime.startsWith('audio/')) return true;
  return AUDIO_EXT_RE.test(att.url || '') || AUDIO_EXT_RE.test(att.filename || '');
}

const VALID_TOWERS = new Set<ArenaTower>(['FIRE', 'AIR', 'EARTH', 'WATER']);

function normalizeTower(raw: unknown): ArenaTower | null {
  const upper = String(raw || '').trim().toUpperCase();
  return VALID_TOWERS.has(upper as ArenaTower) ? (upper as ArenaTower) : null;
}

@Injectable()
export class FeedProjectorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FeedProjectorService.name);
  private sub: Subscription | null = null;

  constructor(
    private readonly bus: HeroesBusService,
    private readonly social: SocialService,
  ) {}

  onModuleInit(): void {
    this.sub = this.bus.events$().subscribe((envelope) => {
      void this.handleEnvelope(envelope).catch((err) => {
        this.logger.warn(
          `Feed projection skipped for ${envelope.topic}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    });
  }

  onModuleDestroy(): void {
    this.sub?.unsubscribe();
    this.sub = null;
  }

  private async handleEnvelope(env: HeroStackBusEnvelopeDto<Record<string, any>>): Promise<void> {
    if (env.projectSlug === 'lemon-heroes' && env.domain === 'post') {
      return; // Manual posts are already persisted by SocialService.createPost
    }

    const p = env.payload ?? {};
    const extId = env.dedupKey || env.eventId;

    if (env.projectSlug === 'lemon-heroes') {
      await this.projectHeroDomainEvent(env.domain, env.event, p, extId);
      return;
    }

    if (env.projectSlug === 'lemon-space') {
      await this.projectSpaceDomainEvent(env.domain, env.event, p, extId);
    }
  }

  private async projectHeroDomainEvent(
    domain: string,
    event: string,
    p: Record<string, any>,
    extId: string,
  ): Promise<void> {
    if (domain === 'hero' && event === 'created') {
      const heroId = String(p.heroId || '');
      const name = String(p.name || heroId);
      const tower = normalizeTower(p.tower);
      const attachments: HeroMediaAttachmentDto[] = p.avatarImageUrl
        ? [{ url: String(p.avatarImageUrl), thumbnailUrl: String(p.avatarImageUrl), mimeType: 'image/png', caption: name }]
        : [];
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'hero_created',
        postType: 'action',
        intent: 'showcase',
        externalEventId: extId,
        tower,
        moodEmoji: '🌟',
        title: `Новый герой в Lemon Heroes: ${name}`,
        text: [
          p.title ? `${p.title}.` : null,
          p.quote ? `«${p.quote}»` : null,
          tower ? `Башня: ${tower}.` : null,
        ]
          .filter(Boolean)
          .join(' '),
        tags: ['new-hero', ...(tower ? [`tower:${tower.toLowerCase()}`] : [])],
        mediaAttachments: attachments,
        eventMeta: { heroId, name, title: p.title, tower },
      });
      return;
    }

    if (domain === 'hero' && event === 'tower_changed') {
      const heroId = String(p.heroId || '');
      const name = String(p.name || heroId);
      const fromTower = p.fromTower ? String(p.fromTower) : null;
      const toTower = p.toTower ? String(p.toTower) : null;
      const normalizedTo = normalizeTower(toTower);
      const title = toTower
        ? fromTower
          ? `${name}: переход ${fromTower} → ${toTower}`
          : `${name} вступает в Башню ${toTower}`
        : `${name} покинул(а) Башню ${fromTower ?? ''}`.trim();

      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'tower_changed',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower: normalizedTo,
        moodEmoji: '🏛️',
        title,
        text: `Изменение привязки к башне: ${fromTower || 'Без башни'} → ${toTower || 'Без башни'}.`,
        tags: [
          'tower-transition',
          ...(normalizedTo ? [`tower:${normalizedTo.toLowerCase()}`] : []),
        ],
        eventMeta: { fromTower, toTower },
      });

      await this.social.recordPathwayEvent({
        heroId,
        eventType: !fromTower && toTower ? 'TOWER_JOINED' : !toTower ? 'TOWER_LEFT' : 'TOWER_CHANGED',
        title,
        description: `Башня: ${fromTower || '—'} → ${toTower || '—'}`,
        towerFrom: fromTower,
        towerTo: toTower,
        sourceApp: 'lemon-heroes',
        externalEventId: extId,
      });
      return;
    }

    if (domain === 'hero' && event === 'rank_changed') {
      const heroId = String(p.heroId || '');
      const name = String(p.name || heroId);
      const fromRankLabel = String(p.fromRankLabel || p.fromRank || '');
      const toRankLabel = String(p.toRankLabel || p.toRank || '');
      const comment = p.comment ? String(p.comment).trim() : '';
      const normalizedTower = normalizeTower(p.tower);
      const title = `${name}: звание ${fromRankLabel} → ${toRankLabel}`;
      const description = comment
        ? `${fromRankLabel} → ${toRankLabel}. Комментарий мастера: «${comment}»`
        : `${fromRankLabel} → ${toRankLabel}.`;

      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'rank_changed',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower: normalizedTower,
        moodEmoji: '👑',
        title,
        text: description,
        tags: [
          'rank-changed',
          'chronology',
          ...(normalizedTower ? [`tower:${normalizedTower.toLowerCase()}`] : []),
        ],
        eventMeta: {
          fromRank: p.fromRank ?? null,
          toRank: p.toRank ?? null,
          fromRankLabel,
          toRankLabel,
          comment: comment || null,
          changedByProfileId: p.changedByProfileId ?? null,
        },
      });

      await this.social.recordPathwayEvent({
        heroId,
        eventType: 'RANK_CHANGED',
        title,
        description,
        towerTo: normalizedTower,
        sourceApp: 'lemon-heroes',
        externalEventId: extId,
        metadata: {
          fromRank: p.fromRank ?? null,
          toRank: p.toRank ?? null,
          comment: comment || null,
          changedByProfileId: p.changedByProfileId ?? null,
        },
      });
      return;
    }

    if (domain === 'hero' && event === 'updated') {
      const heroId = String(p.heroId || '');
      const name = String(p.name || heroId);
      const changedFields = Array.isArray(p.changedFields) ? (p.changedFields as string[]) : [];
      if (changedFields.length === 0) return;

      const summaryLines = Array.isArray(p.summaries) ? (p.summaries as string[]) : [];
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'hero_updated',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower: normalizeTower(p.tower),
        moodEmoji: '📝',
        title: `${name}: обновлено описание (${changedFields.join(', ')})`,
        text:
          summaryLines.length > 0
            ? summaryLines.join('\n')
            : `Обновлены поля профиля: ${changedFields.join(', ')}.`,
        tags: ['profile-update', 'description-updated'],
        eventMeta: { changedFields, summaries: summaryLines },
      });
      return;
    }

    if (domain === 'hero' && event === 'avatar_updated') {
      const heroId = String(p.heroId || '');
      const name = String(p.name || heroId);
      const url = String(p.avatarImageUrl || '');
      if (!url) return;
      const mediaAssetId = p.mediaAssetId ? String(p.mediaAssetId) : undefined;
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'avatar_updated',
        postType: 'action',
        intent: 'showcase',
        externalEventId: extId,
        tower: normalizeTower(p.tower),
        moodEmoji: '🪪',
        title: `${name}: обновлён аватар`,
        text: `У персонажа ${name} появился новый аватар в витрине.`,
        tags: ['avatar-updated'],
        mediaAttachments: [
          {
            ...(mediaAssetId ? { mediaAssetId } : {}),
            url,
            thumbnailUrl: url,
            mimeType: p.mimeType || 'image/png',
            caption: `${name} · Аватар`,
          },
        ],
        eventMeta: { avatarImageUrl: url, ...(mediaAssetId ? { mediaAssetId } : {}) },
      });
      return;
    }

    if (domain === 'hero' && event === 'skill_upserted') {
      const heroId = String(p.heroId || '');
      const name = String(p.name || heroId);
      const skill = p.skill ?? {};
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'skill_upserted',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower: normalizeTower(p.tower),
        moodEmoji: '⚡',
        title: `${name}: навык «${skill.name || 'Skill'}» [${skill.level ?? 4}/5]`,
        text: skill.description
          ? `${skill.description} (категория: ${skill.category || 'ENGINEERING'})`
          : `Обновлён навык в портфолио (${skill.category || 'ENGINEERING'}).`,
        tags: ['skill-updated'],
        eventMeta: { skill },
      });
      return;
    }

    if (domain === 'showcase' && (event === 'asset_added' || event === 'assets_batch_added')) {
      const heroId = String(p.heroId || '');
      const name = String(p.heroName || heroId);
      const items: Array<Record<string, any>> = Array.isArray(p.assets)
        ? p.assets
        : p.asset
          ? [p.asset]
          : [];
      if (items.length === 0) return;

      const audioCount = items.filter((a) => isAudioAttachment(a)).length;
      const allAudio = audioCount === items.length;
      const hasAudio = audioCount > 0;
      const attachments: HeroMediaAttachmentDto[] = items.map((a, idx) => ({
        mediaAssetId: a.mediaAssetId ?? undefined,
        url: String(a.url),
        ...(isAudioAttachment(a) ? {} : { thumbnailUrl: String(a.thumbnailUrl || a.url) }),
        filename: a.filename ?? undefined,
        mimeType: a.mimeType ?? undefined,
        caption: a.title || a.caption || undefined,
        isMain: idx === 0,
      }));

      const title =
        items.length === 1
          ? allAudio
            ? `${name} загрузил(а) трек: ${items[0].title || items[0].filename || 'Аудио'}`
            : `${name} добавил(а) ассет: ${items[0].title || items[0].filename || 'Медиа'}`
          : hasAudio && allAudio
            ? `${name} загрузил(а) ${items.length} аудио-трека(ов)`
            : `${name} добавил(а) ${items.length} медиа-ассетов в витрину`;

      await this.social.createAnnouncementPost({
        heroId,
        eventKind: allAudio ? 'music_added' : 'media_added',
        postType: 'action',
        intent: (items[0].intent as any) || 'showcase',
        externalEventId: extId,
        tower: normalizeTower(p.tower),
        moodEmoji: allAudio ? '🎵' : '🖼️',
        vectorTag: items[0].vectorTag ?? null,
        title,
        text: [
          items[0].caption || null,
          `Слот витрины: ${items[0].slot || 'GALLERY'}.`,
        ]
          .filter(Boolean)
          .join(' '),
        tags: [allAudio ? 'music' : 'showcase-media', ...(hasAudio && !allAudio ? ['music'] : [])],
        mediaAttachments: attachments,
        eventMeta: {
          count: items.length,
          slot: items[0].slot,
          hasAudio,
          assetIds: items.map((a) => String(a.id || '')).filter(Boolean),
          mediaAssetIds: items.map((a) => a.mediaAssetId).filter(Boolean),
        },
      });
      return;
    }

    if (domain === 'showcase' && event === 'asset_deleted') {
      await this.social.cleanupAssetAnnouncementPosts({
        scope: 'showcase',
        heroId: p.heroId ? String(p.heroId) : null,
        heroName: p.heroName ? String(p.heroName) : null,
        assetId: p.assetId ? String(p.assetId) : null,
        mediaAssetId: p.mediaAssetId ? String(p.mediaAssetId) : null,
        url: p.url ? String(p.url) : null,
        thumbnailUrl: p.thumbnailUrl ? String(p.thumbnailUrl) : null,
      });
      return;
    }

    if (domain === 'portfolio' && (event === 'created' || event === 'updated')) {
      const item = p.item ?? p;
      const heroId = String(item.heroId || '');
      const attachments: HeroMediaAttachmentDto[] = item.coverUrl
        ? [
            {
              mediaAssetId: item.mediaAssetId ?? undefined,
              url: String(item.coverUrl),
              thumbnailUrl: String(item.thumbnailUrl || item.coverUrl),
              mimeType: 'image/png',
              caption: item.title,
            },
          ]
        : [];
      const skillsCount = Array.isArray(item.skillIds) ? item.skillIds.length : 0;
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: event === 'created' ? 'portfolio_created' : 'portfolio_updated',
        postType: 'proposal',
        intent: 'showcase',
        externalEventId: extId,
        tower: normalizeTower(item.heroTower),
        moodEmoji: skillsCount >= 2 ? '✨' : '🗂️',
        title:
          event === 'created'
            ? `Новая работа в портфолио: ${item.title}`
            : `Обновлена работа в портфолио: ${item.title}`,
        text:
          item.description ||
          item.subtitle ||
          `Пример работы в портфолио (${item.workType || 'EXAMPLE'}).`,
        portfolioItemId: item.id,
        tags: ['portfolio', ...(Array.isArray(item.tags) ? item.tags.slice(0, 4) : [])],
        mediaAttachments: attachments,
        eventMeta: {
          portfolioItemId: item.id,
          workType: item.workType,
          skillIds: item.skillIds ?? [],
        },
      });
      return;
    }

    if (domain === 'card' && (event === 'created' || event === 'updated')) {
      const card = p.card ?? p;
      const heroId = String(card.heroId || '');
      const attachments: HeroMediaAttachmentDto[] = card.artworkUrl
        ? [
            {
              mediaAssetId: card.mediaAssetId ?? undefined,
              url: String(card.artworkUrl),
              thumbnailUrl: String(card.thumbnailUrl || card.artworkUrl),
              mimeType: 'image/png',
              caption: card.title,
            },
          ]
        : [];
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: event === 'created' ? 'card_created' : 'card_updated',
        postType: 'proposal',
        intent: card.intent || 'showcase',
        externalEventId: extId,
        tower: normalizeTower(card.tower),
        moodEmoji: '📜',
        title:
          event === 'created'
            ? `Новая лор-карточка: ${card.title}`
            : `Обновлена лор-карточка: ${card.title}`,
        text:
          card.description ||
          card.subtitle ||
          `Лор-история (${card.rarity || 'EPIC'}).`,
        cardId: card.id,
        tags: ['lore-card', ...(card.era ? [`era:${String(card.era).toLowerCase()}`] : [])],
        mediaAttachments: attachments,
        eventMeta: { cardId: card.id, cardType: card.cardType, rarity: card.rarity },
      });
      return;
    }

    if (domain === 'tower' && event === 'achievement_awarded') {
      const ach = p.achievement ?? p;
      const recipients: Array<{ heroId: string; heroName?: string }> = Array.isArray(ach.recipients)
        ? ach.recipients
        : [];
      const leadHeroId = recipients[0]?.heroId || ach.awardedByActorId || 'actor-starleader';
      const names = recipients.map((r) => r.heroName || r.heroId).join(', ');
      await this.social.createAnnouncementPost({
        heroId: leadHeroId,
        eventKind: 'achievement_awarded',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower: normalizeTower(ach.towerElement),
        moodEmoji: ach.badgeIcon || '🏆',
        title: `Получено достижение: ${ach.title}`,
        text: `${ach.description}${names ? `\nПолучатели: ${names}` : ''}`,
        tags: ['achievement', ...(ach.towerElement ? [`tower:${String(ach.towerElement).toLowerCase()}`] : [])],
        mediaAttachments: ach.imageUrl
          ? [{ url: String(ach.imageUrl), thumbnailUrl: String(ach.imageUrl), mimeType: 'image/svg+xml', caption: ach.title }]
          : [],
        eventMeta: { achievementId: ach.id, rarity: ach.rarity, recipients },
      });

      for (const r of recipients) {
        await this.social.recordPathwayEvent({
          heroId: r.heroId,
          eventType: 'ACHIEVEMENT_AWARDED',
          title: `Достижение: ${ach.title}`,
          description: ach.description,
          towerTo: ach.towerElement ?? null,
          achievementId: ach.id,
          sourceApp: 'lemon-heroes',
          externalEventId: `${extId}:${r.heroId}`,
          metadata: { rarity: ach.rarity, awardedByName: ach.awardedByName },
        });
      }
      return;
    }

    if (domain === 'tower' && event === 'asset_attached') {
      const asset = p.asset ?? p;
      const isAudio = asset.kind === 'AUDIO' || isAudioAttachment(asset);
      await this.social.createAnnouncementPost({
        heroId: String(asset.actorId || 'actor-starleader'),
        eventKind: isAudio ? 'music_added' : 'media_added',
        postType: 'action',
        intent: 'showcase',
        externalEventId: extId,
        tower: normalizeTower(asset.towerElement),
        moodEmoji: isAudio ? '🎵' : '🏛️',
        title: isAudio
          ? `Новый трек в Башне ${asset.towerElement}: ${asset.title}`
          : `Новый медиа-ассет Башни ${asset.towerElement}: ${asset.title}`,
        text: asset.description || `Добавлен ассет типа ${asset.kind || 'IMAGE'} в галерею башни.`,
        tags: ['tower-asset', isAudio ? 'music' : 'media'],
        mediaAttachments: [
          {
            mediaAssetId: asset.mediaAssetId ?? undefined,
            url: String(asset.url),
            ...(isAudio ? {} : { thumbnailUrl: String(asset.thumbnailUrl || asset.url) }),
            filename: asset.filename ?? undefined,
            mimeType: asset.mimeType ?? (isAudio ? 'audio/mpeg' : undefined),
            caption: asset.title,
          },
        ],
        eventMeta: {
          towerElement: asset.towerElement,
          kind: asset.kind,
          towerAssetId: asset.id ? String(asset.id) : null,
          mediaAssetId: asset.mediaAssetId ?? null,
        },
      });
      return;
    }

    if (domain === 'tower' && event === 'asset_deleted') {
      await this.social.cleanupAssetAnnouncementPosts({
        scope: 'tower',
        assetId: p.assetId ? String(p.assetId) : null,
        mediaAssetId: p.mediaAssetId ? String(p.mediaAssetId) : null,
        url: p.url ? String(p.url) : null,
        thumbnailUrl: p.thumbnailUrl ? String(p.thumbnailUrl) : null,
      });
    }
  }

  private async projectSpaceDomainEvent(
    domain: string,
    event: string,
    p: Record<string, any>,
    extId: string,
  ): Promise<void> {
    const heroId = String(
      p.heroId ||
        p.actorId ||
        p.characterId ||
        p.grant?.recipientActorIds?.[0] ||
        p.achievement?.actorId ||
        p.data?.grant?.recipientActorIds?.[0] ||
        p.data?.achievement?.actorId ||
        p.resident?.actorId ||
        p.resident?.id ||
        'actor-antigravity-agent',
    );
    const tower = normalizeTower(
      p.tower ||
        p.towerTo ||
        p.grant?.towerElement ||
        p.achievement?.towerElement ||
        p.reward?.towerElement ||
        p.baseId?.replace(/^tower-/, ''),
    );

    if (domain === 'tower') {
      const isJoin = event === 'joined';
      const towerTo = p.towerTo || p.tower || p.baseId || null;
      const towerFrom = p.towerFrom || null;
      const title = isJoin
        ? `🏛️ Вступление в башню / станцию: ${towerTo || p.stationId || 'Lemon Space'}`
        : `🏛️ Переход в мире Lemon Space (${towerTo || p.baseId || event})`;
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'tower_changed',
        sourceApp: 'lemon-space',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower,
        moodEmoji: '🏛️',
        title,
        text: String(p.description || p.note || `Событие Lemon Space: ${domain}.${event}`),
        tags: ['lemon-space', 'tower-transition'],
        eventMeta: { towerFrom, towerTo, stationId: p.stationId, baseId: p.baseId },
      });
      await this.social.recordPathwayEvent({
        heroId,
        eventType: isJoin ? 'TOWER_JOINED' : event === 'left' ? 'TOWER_LEFT' : 'TOWER_CHANGED',
        title,
        description: p.description ? String(p.description) : null,
        towerFrom: towerFrom ? String(towerFrom) : null,
        towerTo: towerTo ? String(towerTo) : null,
        sourceApp: 'lemon-space',
        externalEventId: extId,
        metadata: p,
      });
      return;
    }

    if (domain === 'waypoint') {
      const wp = p.waypoint ?? p;
      const wpId = String(wp.id || p.waypointId || '').trim();
      const rawTitle = String(wp.title || p.waypointTitle || '').trim();
      // HPB-33: ignore nameless internal waypoint pings so feed never shows duplicate "Новый Waypoint: Waypoint"
      if (!rawTitle || rawTitle.toLowerCase() === 'waypoint') {
        return;
      }
      const wpTitle = rawTitle;
      const stage = wp.stage || p.stage || null;
      const dedupExtId = wpId ? `waypoint:${wpId}:${event}:${String(stage ?? '')}` : extId;
      const title =
        event === 'graduated'
          ? `🚀 Waypoint вырос в станцию: ${wpTitle}`
          : stage
            ? `🧭 Waypoint «${wpTitle}» → этап ${stage}`
            : `🧭 Новый Waypoint: ${wpTitle}`;
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'waypoint_updated',
        sourceApp: 'lemon-space',
        postType: 'action',
        intent: 'summary',
        externalEventId: dedupExtId,
        tower,
        moodEmoji: '🧭',
        title,
        text: String(wp.description || p.description || `Движение по пути в Lemon Space (${event}).`),
        tags: ['lemon-space', 'waypoint', ...(stage ? [`stage:${String(stage).toLowerCase()}`] : [])],
        eventMeta: { waypointId: wpId, waypointTitle: wpTitle, stage },
      });
      await this.social.recordPathwayEvent({
        heroId,
        eventType:
          event === 'created'
            ? 'WAYPOINT_CREATED'
            : event === 'graduated'
              ? 'WAYPOINT_GRADUATED'
              : 'WAYPOINT_STAGE_CHANGED',
        title,
        description: wp.description ? String(wp.description) : null,
        waypointId: wpId || null,
        waypointTitle: wpTitle,
        waypointStage: stage ? String(stage) : null,
        sourceApp: 'lemon-space',
        externalEventId: extId,
        metadata: p,
      });
      return;
    }

    if (domain === 'task') {
      const taskId = String(p.taskId || p.task?.id || '');
      const taskTitle = String(p.taskTitle || p.task?.title || taskId || 'Задача');
      const title = `✅ Закрыта задача в Lemon Space: ${taskTitle}`;
      await this.social.createAnnouncementPost({
        heroId,
        eventKind: 'task_completed',
        sourceApp: 'lemon-space',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower,
        moodEmoji: '✅',
        title,
        text: String(p.note || p.description || `Задача ${taskId} проверена и завершена.`),
        tags: ['lemon-space', 'task-completed'],
        eventMeta: { taskId, taskTitle, baseId: p.baseId },
      });
      await this.social.recordPathwayEvent({
        heroId,
        eventType: 'TASK_COMPLETED',
        title,
        description: p.note ? String(p.note) : null,
        taskId: taskId || null,
        taskTitle,
        towerTo: tower,
        sourceApp: 'lemon-space',
        externalEventId: extId,
        metadata: p,
      });
      return;
    }

    if (domain === 'reward' && event === 'issued') {
      const reward = p.reward ?? p.data?.reward ?? p;
      const recipients: string[] =
        Array.isArray(reward.recipientActorIds) && reward.recipientActorIds.length > 0
          ? reward.recipientActorIds.map(String)
          : [heroId];
      const rewardTitle = String(reward.title || 'Награда пути');
      const skills: string[] = Array.isArray(reward.skillIds) ? reward.skillIds.map(String) : [];

      for (const recipientId of recipients) {
        const xpDelta = Number(reward.perActorPP?.[recipientId] ?? reward.ppBreakdown?.totalPP ?? 0);
        const title = `✨ Награда пути (+${xpDelta} XP): ${rewardTitle}`;
        const perHeroExtId = recipients.length > 1 ? `${extId}:${recipientId}` : extId;
        await this.social.createAnnouncementPost({
          heroId: recipientId,
          eventKind: 'task_completed',
          sourceApp: 'lemon-space',
          postType: 'action',
          intent: 'summary',
          externalEventId: perHeroExtId,
          tower,
          moodEmoji: '✨',
          title,
          text: String(reward.summary || `Получено +${xpDelta} PP за точку пути в Lemon Space.`),
          tags: ['lemon-space', 'path-reward', 'xp', ...skills.map((s) => `skill:${s}`)],
          eventMeta: {
            rewardId: reward.id,
            xpDelta,
            skillIds: skills,
            pointId: reward.pointId ?? null,
            zoneId: reward.zoneId ?? null,
          },
        });
        await this.social.recordPathwayEvent({
          heroId: recipientId,
          eventType: 'TASK_COMPLETED',
          title,
          description: reward.summary ? String(reward.summary) : null,
          taskId: reward.taskId ? String(reward.taskId) : null,
          taskTitle: rewardTitle,
          waypointId: reward.pointId ? String(reward.pointId) : null,
          towerTo: tower,
          sourceApp: 'lemon-space',
          externalEventId: perHeroExtId,
          metadata: { rewardId: reward.id, xpDelta, skillIds: skills, ppBreakdown: reward.ppBreakdown },
        });
      }
      return;
    }

    if (domain === 'hero' && event === 'leveled_up') {
      const targetHeroId = String(p.actorId || p.heroId || p.data?.actorId || heroId);
      const newLevel = Number(p.newLevel ?? p.data?.newLevel ?? 2);
      const totalXp = Number(p.totalXp ?? p.data?.totalXp ?? 0);
      const triggerTitle = String(p.triggerTitle || p.data?.triggerTitle || 'новый этап пути');
      const title = `🎉 Новый уровень: Lv.${newLevel} (${totalXp} XP)`;
      await this.social.createAnnouncementPost({
        heroId: targetHeroId,
        eventKind: 'rank_changed',
        sourceApp: 'lemon-space',
        postType: 'action',
        intent: 'summary',
        externalEventId: extId,
        tower,
        moodEmoji: '🎉',
        title,
        text: `Герой достиг уровня Lv.${newLevel} (всего ${totalXp} XP) благодаря «${triggerTitle}».`,
        tags: ['lemon-space', 'level-up', `lv-${newLevel}`],
        eventMeta: { prevLevel: p.prevLevel ?? p.data?.prevLevel, newLevel, totalXp, triggerTitle },
      });
      await this.social.recordPathwayEvent({
        heroId: targetHeroId,
        eventType: 'RANK_CHANGED',
        title,
        description: `Достигнут Lv.${newLevel} (${totalXp} XP) · ${triggerTitle}`,
        sourceApp: 'lemon-space',
        externalEventId: extId,
        metadata: p,
      });
      return;
    }

    if (domain === 'achievement') {
      const rec = p.grant ?? p.achievement ?? p.data?.grant ?? p.data?.achievement ?? p.record ?? p;
      const recipients: string[] =
        Array.isArray(rec.recipientActorIds) && rec.recipientActorIds.length > 0
          ? rec.recipientActorIds.map(String)
          : [String(rec.actorId || heroId)];
      const icon = String(rec.icon || '🏆');
      const achTitle = String(rec.title || 'Достижение Lemon Space');
      const points = Number(rec.points ?? 0);
      const title = `${icon} Достижение: ${achTitle}${points > 0 ? ` (+${points} XP)` : ''}`;

      for (const recipientId of recipients) {
        const perHeroExtId = recipients.length > 1 ? `${extId}:${recipientId}` : extId;
        await this.social.createAnnouncementPost({
          heroId: recipientId,
          eventKind: 'achievement_awarded',
          sourceApp: 'lemon-space',
          postType: 'action',
          intent: 'summary',
          externalEventId: perHeroExtId,
          tower,
          moodEmoji: icon,
          title,
          text: String(rec.reason || rec.summary || rec.description || 'Выдано эмитентом достижений Lemon Space.'),
          tags: [
            'lemon-space',
            'achievement',
            ...(rec.code ? [String(rec.code)] : []),
            ...(rec.rarity ? [`rarity:${String(rec.rarity).toLowerCase()}`] : []),
          ],
          eventMeta: {
            achievementId: rec.id,
            code: rec.code ?? null,
            rarity: rec.rarity ?? null,
            points,
            recipientActorIds: recipients,
            pointId: rec.pointId ?? null,
            rewardId: rec.rewardId ?? null,
          },
        });
        await this.social.recordPathwayEvent({
          heroId: recipientId,
          eventType: 'ACHIEVEMENT_AWARDED',
          title,
          description: rec.reason || rec.summary || rec.description ? String(rec.reason || rec.summary || rec.description) : null,
          achievementId: rec.id ? String(rec.id) : null,
          waypointId: rec.pointId ? String(rec.pointId) : null,
          towerTo: tower,
          sourceApp: 'lemon-space',
          externalEventId: perHeroExtId,
          metadata: { grant: rec },
        });
      }
    }
  }
}
