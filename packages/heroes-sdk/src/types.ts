import type {
  ActorSkillCategory,
  ActorSkillDto,
  ActorSkillLevel,
} from './actors-skills.seed';
import type {
  ArenaAccentColor,
  ArenaActorCardDto,
  ArenaActorCategory,
  ArenaTower,
  HeroPhraseItemDto,
  HeroPhraseKind,
  HeroSampleVoicesDto,
} from './actors.seed';
import type { TowerElement } from './towers.seed';
import type { GuildRank, GuildRankMeta } from './ranks';
import type { HeroSpecialization, HeroWorkMode } from './specializations';

export type {
  ActorSkillCategory,
  ActorSkillDto,
  ActorSkillLevel,
  ArenaAccentColor,
  ArenaActorCardDto,
  ArenaActorCategory,
  ArenaTower,
  GuildRank,
  GuildRankMeta,
  HeroPhraseItemDto,
  HeroPhraseKind,
  HeroSampleVoicesDto,
  HeroSpecialization,
  HeroWorkMode,
  TowerElement,
};

export type HeroLifecycleStatus = 'ACTIVE' | 'ARCHIVED';

export interface HeroLevelSummaryDto {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

export interface HeroOffboardingSummaryDto {
  heroId: string;
  name: string;
  status: HeroLifecycleStatus;
  isCanonical: boolean;
  tower: ArenaTower | null;
  level: number;
  totalXp: number;
  rewardsCount: number;
  achievementsCount: number;
  activeZonesCount: number;
  portfolioCount: number;
  assetsCount: number;
  cardsCount: number;
  postsCount: number;
  economyBalances: Record<string, number>;
  returnTreasuryAccountId: string;
  recommendedAction: 'ARCHIVE' | 'PURGE';
  recommendationReason: string;
}

export type HeroCardProfileDto = ArenaActorCardDto & {
  era?: string | null;
  visibility?: 'PUBLIC' | 'PRIVATE';
  isCanonical?: boolean;
  updatedAt?: string;
  status?: HeroLifecycleStatus;
  archivedAt?: string | null;
  archivedReason?: string | null;
  level?: number;
  totalXp?: number;
  progression?: HeroLevelSummaryDto;
};

export interface ListHeroesQuery {
  category?: string;
  search?: string;
  tower?: string;
  specialization?: HeroSpecialization | string;
  workMode?: HeroWorkMode | string;
  guildRank?: GuildRank | string;
  isLead?: string | boolean;
  skill?: string;
  includeArchived?: boolean;
  status?: HeroLifecycleStatus | 'ALL' | string;
}

export interface MatchHeroesForTaskInput {
  task?: string;
  requiredSkills?: string[];
  requiredConditions?: string[];
  requiredSpecializations?: HeroSpecialization[];
  workMode?: HeroWorkMode;
  tower?: ArenaTower;
  limit?: number;
}

export interface ActorTaskMatchDto {
  actor: {
    id: string;
    handle: string;
    name: string;
    title: string;
    avatarIcon: string;
    avatarImageUrl?: string | null;
    accentColor: ArenaAccentColor;
    tower?: ArenaTower;
    specialization?: HeroSpecialization;
    secondarySpecializations?: HeroSpecialization[];
    workMode?: HeroWorkMode;
    engineeringRole?: string;
    workConditions?: string[];
  };
  score: number;
  fitPercent: number;
  matchedSkills: ActorSkillDto[];
  matchedKeywords: string[];
  suggestedRole: string;
  reasons: string[];
}

export type ShowcaseAssetSlot =
  | 'HERO_BANNER'
  | 'ATTENTION_HOOK'
  | 'VECTOR_EXAMPLE'
  | 'DECISION_CARD'
  | 'SKIN_ERA'
  | 'GALLERY';

export type ShowcaseAssetIntent =
  | 'showcase'
  | 'support'
  | 'counter'
  | 'paradox'
  | 'summary';

export interface HeroMediaAttachmentDto {
  mediaAssetId?: string;
  url: string;
  thumbnailUrl?: string;
  filename?: string;
  mimeType?: string;
  caption?: string;
  isMain?: boolean;
}

export interface CharacterShowcaseAssetDto {
  id: string;
  actorId: string;
  mediaAssetId: string | null;
  slot: ShowcaseAssetSlot;
  intent: ShowcaseAssetIntent;
  vectorTag: string | null;
  title: string | null;
  caption: string | null;
  url: string;
  thumbnailUrl: string | null;
  filename: string | null;
  mimeType: string | null;
  sourceAssetId: string | null;
  style: string | null;
  prompt: string | null;
  tags: string[];
  visibility: 'PUBLIC' | 'PRIVATE';
  sortOrder: number;
  usageCount: number;
  source: 'SHOWCASE_DB' | 'MEDIA_HUB' | 'SEED';
  createdAt: string;
}

export interface CharacterViewNoteDto {
  id: string;
  boardId: string;
  dateKey: string;
  time: string;
  type: string;
  eventKind?: HeroFeedEventKind;
  actorId: string;
  actorName: string;
  title: string | null;
  text: string;
  moodEmoji: string | null;
  tags: string[];
  mediaAttachments: HeroMediaAttachmentDto[];
  cardId?: string | null;
  portfolioItemId?: string | null;
  isPinnedToHero: boolean;
  votesCount: number;
  seasonsNoteId: string | null;
  seasonsSyncedAt: string | null;
  createdAt: string;
}

export interface CharacterDevelopmentVectorDto {
  tag: string;
  label: string;
  source: 'WORK_CONDITION' | 'NOTE' | 'ASSET' | 'AFFINITY';
  notesCount: number;
  assetsCount: number;
}

export interface CharacterShowcaseResponseDto {
  actor: HeroCardProfileDto;
  folderPath: string;
  seasonsFeedSlug: string;
  assets: CharacterShowcaseAssetDto[];
  portfolio?: HeroPortfolioItemDto[];
  views: CharacterViewNoteDto[];
  developmentVectors: CharacterDevelopmentVectorDto[];
  seasonsFeed: {
    connected: boolean;
    total: number;
    items: any[];
    error?: string;
  };
  agentBrief: {
    recommendedAssetIds: string[];
    exampleDecisionsCount: number;
    summaryPromptHint: string;
    primarySkills?: Array<{ id: string; name: string; category: string; level: number }>;
    skillTags?: string[];
    portfolioWorksBySkill?: Record<string, Array<{ id: string; title: string; workType: HeroPortfolioWorkType }>>;
  };
}

export type HeroPortfolioWorkType = 'EXAMPLE' | 'CASE' | 'CONCEPT' | 'SYNERGY';
export type HeroPortfolioGallerySource = 'SHOWCASE_ASSET' | 'MEDIA_HUB' | 'URL';

export interface HeroPortfolioGalleryItemDto {
  id: string;
  url: string;
  thumbnailUrl?: string | null;
  mediaAssetId?: string | null;
  showcaseAssetId?: string | null;
  source: HeroPortfolioGallerySource;
  title?: string | null;
  caption?: string | null;
  isMain?: boolean;
}

export interface HeroPortfolioItemDto {
  id: string;
  heroId: string;
  heroName?: string;
  heroHandle?: string;
  heroAvatarIcon?: string;
  heroAvatarImageUrl?: string | null;
  heroAccentColor?: ArenaAccentColor;
  heroTower?: ArenaTower | null;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  workType: HeroPortfolioWorkType;
  skillIds: string[];
  assetIds: string[];
  gallery?: HeroPortfolioGalleryItemDto[];
  coverUrl: string | null;
  thumbnailUrl: string | null;
  mediaAssetId: string | null;
  era: string | null;
  style: string | null;
  prompt: string | null;
  resultUrl: string | null;
  tags: string[];
  metrics: Record<string, unknown>;
  isFeatured: boolean;
  sortOrder: number;
  visibility: 'PUBLIC' | 'PRIVATE';
  createdByProfileId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListPortfolioQuery {
  heroId?: string;
  skillId?: string;
  workType?: HeroPortfolioWorkType | string;
  tower?: ArenaTower | string;
  era?: string;
  featured?: boolean;
  synergyOnly?: boolean;
  search?: string;
}

export interface CreatePortfolioItemInput {
  heroId: string;
  slug?: string;
  title: string;
  subtitle?: string;
  description?: string;
  workType?: HeroPortfolioWorkType;
  skillIds: string[];
  assetIds?: string[];
  gallery?: HeroPortfolioGalleryItemDto[];
  coverUrl?: string;
  thumbnailUrl?: string;
  mediaAssetId?: string;
  dataBase64?: string;
  filename?: string;
  mimeType?: string;
  era?: string;
  style?: string;
  prompt?: string;
  resultUrl?: string;
  tags?: string[];
  metrics?: Record<string, unknown>;
  isFeatured?: boolean;
  sortOrder?: number;
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export interface UpdatePortfolioItemInput {
  title?: string;
  subtitle?: string | null;
  description?: string | null;
  workType?: HeroPortfolioWorkType;
  skillIds?: string[];
  assetIds?: string[];
  gallery?: HeroPortfolioGalleryItemDto[];
  coverUrl?: string | null;
  thumbnailUrl?: string | null;
  mediaAssetId?: string | null;
  dataBase64?: string;
  filename?: string;
  mimeType?: string;
  era?: string | null;
  style?: string | null;
  prompt?: string | null;
  resultUrl?: string | null;
  tags?: string[];
  metrics?: Record<string, unknown>;
  isFeatured?: boolean;
  sortOrder?: number;
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export type HeroCardType = 'IDENTITY' | 'SKIN' | 'DECISION' | 'ERA';
export type HeroCardRarity = 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC';

export interface CollectibleHeroCardDto {
  id: string;
  heroId: string;
  heroName?: string;
  heroAvatarIcon?: string;
  heroAvatarImageUrl?: string | null;
  heroAccentColor?: ArenaAccentColor;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  cardType: HeroCardType;
  rarity: HeroCardRarity;
  era: string | null;
  intent: ShowcaseAssetIntent;
  tower: ArenaTower | null;
  artworkUrl: string | null;
  thumbnailUrl: string | null;
  mediaAssetId: string | null;
  prompt: string | null;
  style: string | null;
  tags: string[];
  stats: Record<string, unknown>;
  visibility: 'PUBLIC' | 'PRIVATE';
  createdByProfileId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type HeroRelationType = 'FOLLOW' | 'ALLY' | 'RIVAL' | 'MENTOR';

export interface HeroRelationDto {
  id: string;
  sourceHeroId: string;
  sourceHeroName?: string;
  sourceHeroAvatarIcon?: string;
  sourceHeroAvatarImageUrl?: string | null;
  targetHeroId: string;
  targetHeroName?: string;
  targetHeroAvatarIcon?: string;
  targetHeroAvatarImageUrl?: string | null;
  relationType: HeroRelationType;
  note: string | null;
  createdByProfileId: string | null;
  createdAt: string;
}

export interface HeroPostReactionSummaryDto {
  emoji: string;
  count: number;
  reactorHeroIds: string[];
}

/* ------------------------------- Towers -------------------------------- */

export interface TowerCountsDto {
  heroes: number;
  achievements: number;
  assets: number;
}

export type TowerEconomyOwnerType = 'TOWER' | 'EMITTER';

export interface TowerEconomyBalanceDto {
  towerElement: TowerElement;
  accountId: string | null;
  ownerType: TowerEconomyOwnerType | null;
  displayName: string | null;
  balances: Record<string, number>;
  available: boolean;
  updatedAt: string | null;
}

export interface TowerEconomyBalancesResponseDto {
  available: boolean;
  updatedAt: string | null;
  items: TowerEconomyBalanceDto[];
}

export interface TowerDto {
  element: TowerElement;
  slug: string;
  title: string;
  shortName: string;
  emoji: string;
  subtitle: string;
  description: string;
  currencyCode: string;
  currencySymbol: string;
  currencyName: string;
  accentColor: ArenaAccentColor;
  sortOrder: number;
  isOpen: boolean;
  coverImageUrl?: string | null;
  coverTags?: string[];
  counts?: TowerCountsDto;
  createdAt?: string;
  updatedAt?: string;
}

export interface TowerAchievementRecipientDto {
  heroId: string;
  heroName: string;
  heroHandle: string;
  heroAvatarIcon: string;
  heroAvatarImageUrl: string | null;
  role: string;
}

export interface TowerAchievementDto {
  id: string;
  towerElement: TowerElement | null;
  title: string;
  description: string;
  imageUrl: string;
  badgeIcon: string | null;
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC';
  awardedByActorId: string | null;
  awardedByName: string;
  noteRef: string | null;
  visibility: 'PUBLIC' | 'PRIVATE';
  recipients: TowerAchievementRecipientDto[];
  createdAt: string;
}

export interface TowerAssetDto {
  id: string;
  towerElement: TowerElement;
  mediaAssetId: string | null;
  title: string;
  description: string | null;
  kind: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT';
  url: string;
  thumbnailUrl: string | null;
  filename: string | null;
  mimeType: string | null;
  actorId: string | null;
  tags: string[];
  visibility: 'PUBLIC' | 'PRIVATE';
  sortOrder: number;
  createdAt: string;
}

export interface TowerDetailDto {
  tower: TowerDto;
  heroes: ArenaActorCardDto[];
  achievements: TowerAchievementDto[];
  assets: TowerAssetDto[];
}

export interface AwardTowerAchievementInput {
  title: string;
  description: string;
  imageUrl?: string;
  badgeIcon?: string;
  rarity?: 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC';
  towerElement?: TowerElement | null;
  awardedByActorId?: string | null;
  awardedByName?: string;
  noteRef?: string | null;
  recipientHeroIds: string[];
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export interface AttachTowerAssetInput {
  title: string;
  description?: string;
  kind?: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT';
  url: string;
  thumbnailUrl?: string;
  mediaAssetId?: string;
  filename?: string;
  mimeType?: string;
  actorId?: string;
  tags?: string[];
  visibility?: 'PUBLIC' | 'PRIVATE';
  sortOrder?: number;
}

export type HeroFeedEventKind =
  | 'manual'
  | 'hero_created'
  | 'hero_updated'
  | 'avatar_updated'
  | 'skill_upserted'
  | 'media_added'
  | 'music_added'
  | 'card_created'
  | 'card_updated'
  | 'portfolio_created'
  | 'portfolio_updated'
  | 'tower_changed'
  | 'rank_changed'
  | 'waypoint_updated'
  | 'task_completed'
  | 'achievement_awarded'
  | 'system_event';

export type HeroFeedEventCategory =
  | 'all'
  | 'posts'
  | 'heroes'
  | 'media'
  | 'music'
  | 'descriptions'
  | 'space';

export type HeroPathwayEventType =
  | 'TOWER_JOINED'
  | 'TOWER_CHANGED'
  | 'TOWER_LEFT'
  | 'RANK_CHANGED'
  | 'WAYPOINT_CREATED'
  | 'WAYPOINT_STAGE_CHANGED'
  | 'WAYPOINT_GRADUATED'
  | 'TASK_COMPLETED'
  | 'ACHIEVEMENT_AWARDED';

export interface HeroPathwayEventDto {
  id: string;
  heroId: string;
  eventType: HeroPathwayEventType;
  title: string;
  description: string | null;
  towerFrom: string | null;
  towerTo: string | null;
  waypointId: string | null;
  waypointTitle: string | null;
  waypointStage: string | null;
  taskId: string | null;
  taskTitle: string | null;
  achievementId: string | null;
  sourceApp: string;
  externalEventId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface StudioPromptEntryDto {
  id: string;
  heroId: string;
  heroName: string;
  heroHandle: string;
  heroAvatarIcon: string;
  heroAvatarImageUrl: string | null;
  tower: ArenaTower | null;
  title: string;
  prompt: string;
  style: string | null;
  slot: ShowcaseAssetSlot | 'CARD' | 'AVATAR_PROMPT' | 'CARD_PROMPT';
  resultUrl: string | null;
  resultThumbnailUrl: string | null;
  resultMimeType: string | null;
  usageCount: number;
  source: 'SHOWCASE_ASSET' | 'HERO_CARD' | 'PROMPT_LIBRARY';
  createdAt: string;
}

export interface StudioPromptsPageDto {
  items: StudioPromptEntryDto[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface HeroStackBusEnvelopeDto<TPayload = Record<string, unknown>> {
  eventId: string;
  seq: number;
  topic: string;
  projectSlug: string;
  domain: string;
  event: string;
  sourceApp: string;
  timestamp: string;
  correlationId?: string;
  dedupKey?: string;
  tags?: string[];
  payload: TPayload;
}

export interface HeroPostDto {
  id: string;
  heroId: string;
  heroName: string;
  heroHandle: string;
  heroAvatarIcon: string;
  heroAvatarImageUrl?: string | null;
  heroAccentColor: ArenaAccentColor;
  coHeroId: string | null;
  coHeroName?: string | null;
  authorProfileId: string | null;
  parentPostId: string | null;
  postType: 'thought' | 'action' | 'proposal' | 'dialogue';
  intent: ShowcaseAssetIntent;
  eventKind?: HeroFeedEventKind;
  sourceApp?: string | null;
  eventMeta?: Record<string, unknown> | null;
  tower: ArenaTower | null;
  title: string | null;
  text: string;
  moodEmoji: string | null;
  vectorTag: string | null;
  tags: string[];
  mediaAttachments: HeroMediaAttachmentDto[];
  cardId: string | null;
  portfolioItemId?: string | null;
  isPinned: boolean;
  reactions: HeroPostReactionSummaryDto[];
  repliesCount: number;
  replies?: HeroPostDto[];
  seasonsNoteId: string | null;
  seasonsFeedSlug: string | null;
  seasonsSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NotificationSourceKind = 'NATIVE' | 'BOARD' | 'LOCAL';

export interface HeroNotificationDto {
  id: string;
  source: NotificationSourceKind;
  priority: number;
  title: string;
  message: string;
  badge?: string | null;
  emoji?: string | null;
  actorId?: string | null;
  actorName?: string | null;
  coActorId?: string | null;
  coActorName?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  boardSlug?: string | null;
  boardNoteId?: string | null;
  dateKey?: string | null;
  time?: string | null;
  isPinned?: boolean;
  tags?: string[];
  createdAt: string;
  expiresAt?: string | null;
}

export interface NotificationsFeedResponseDto {
  items: HeroNotificationDto[];
  primaryCount: number;
  boardCount: number;
  boardSlug: string;
  boardUrl: string;
}
