import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type {
  ArenaTower,
  CollectibleHeroCardDto,
  HeroFeedEventCategory,
  HeroMediaAttachmentDto,
  HeroPortfolioItemDto,
  HeroPostDto,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { ProfileService } from '../../core/services/profile.service';
import {
  getAccentPillClasses,
  getFeedEventKindMeta,
  isAudioMedia,
  isImageMedia,
  isVideoMedia,
  TOWER_META,
} from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { HeroCardEmbedComponent } from '../../shared/components/hero-card-embed.component';
import { HeroPortfolioEmbedComponent } from '../../shared/components/hero-portfolio-embed.component';

interface FeedQueuedMedia {
  id: string;
  file: File;
  filename: string;
  mimeType: string;
  previewUrl: string;
  isAudio: boolean;
  isImage: boolean;
}

@Component({
  selector: 'app-hero-feed-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ActorAvatarComponent,
    HeroCardEmbedComponent,
    HeroPortfolioEmbedComponent,
    SmoothImageDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-feed-page.component.html',
})
export class HeroFeedPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly profile = inject(ProfileService);
  protected readonly getAccentPillClasses = getAccentPillClasses;
  protected readonly getFeedEventKindMeta = getFeedEventKindMeta;
  protected readonly isAudioMedia = isAudioMedia;
  protected readonly isVideoMedia = isVideoMedia;
  protected readonly isImageMedia = isImageMedia;
  protected readonly towerMeta = TOWER_META;

  readonly posts = signal<HeroPostDto[]>([]);
  readonly cards = signal<CollectibleHeroCardDto[]>([]);
  readonly portfolioItems = signal<HeroPortfolioItemDto[]>([]);
  readonly loading = signal<boolean>(false);
  readonly submitting = signal<boolean>(false);
  readonly selectedTower = signal<'ALL' | ArenaTower>('ALL');
  readonly selectedCategory = signal<HeroFeedEventCategory>('all');
  readonly selectedIntent = signal<'ALL' | ShowcaseAssetIntent>('ALL');
  readonly filterHeroId = signal<string>('');
  readonly activeReplyPostId = signal<string | null>(null);
  readonly queuedMedia = signal<FeedQueuedMedia[]>([]);
  searchQuery = '';

  draftTitle = '';
  draftText = '';
  draftIntent: ShowcaseAssetIntent = 'showcase';
  draftPostType: 'thought' | 'action' | 'proposal' = 'thought';
  draftMood = '✨';
  draftVectorTag = '';
  readonly draftCardId = signal<string>('');
  readonly draftPortfolioItemId = signal<string>('');
  replyDraft = '';

  readonly quickEmojis = ['❤️', '🔥', '⚡', '🧠', '🌿'];
  readonly eventCategories: Array<{ id: HeroFeedEventCategory; label: string }> = [
    { id: 'all', label: '🌐 Все события' },
    { id: 'posts', label: '💬 Посты героев' },
    { id: 'heroes', label: '🌟 Герои' },
    { id: 'media', label: '🖼️ Картинки' },
    { id: 'music', label: '🎵 Музыка' },
    { id: 'descriptions', label: '📝 Описания' },
    { id: 'space', label: '🧭 Башни и Путь' },
  ];
  readonly towers: Array<{ id: 'ALL' | ArenaTower; label: string }> = [
    { id: 'ALL', label: 'Все Башни' },
    { id: 'FIRE', label: '🔥 Огонь' },
    { id: 'AIR', label: '🌬️ Воздух' },
    { id: 'EARTH', label: '🌿 Земля' },
    { id: 'WATER', label: '💧 Вода' },
  ];

  readonly activeHero = computed(() => {
    const id = this.profile.activeHeroId();
    return this.heroesApi.heroes().find((h) => h.id === id) ?? this.heroesApi.heroes()[0] ?? null;
  });

  readonly selectedDraftCard = computed<CollectibleHeroCardDto | null>(() => {
    const id = this.draftCardId().trim();
    if (!id) return null;
    return this.cards().find((c) => c.id === id) ?? null;
  });

  readonly selectedDraftPortfolio = computed<HeroPortfolioItemDto | null>(() => {
    const id = this.draftPortfolioItemId().trim();
    if (!id) return null;
    return this.portfolioItems().find((p) => p.id === id) ?? null;
  });

  readonly skillNameMap = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const hero of this.heroesApi.heroes()) {
      for (const s of hero.skills ?? []) {
        map[s.id] = s.name;
      }
    }
    return map;
  });

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    void this.heroesApi.listCards?.().then((c) => this.cards.set(c)).catch(() => undefined);
    void this.heroesApi.listPortfolio?.().then((p) => this.portfolioItems.set(p)).catch(() => undefined);
    this.route.queryParamMap.subscribe((params) => {
      this.filterHeroId.set(params.get('heroId') || '');
      const cardId = params.get('cardId')?.trim();
      if (cardId) {
        this.draftCardId.set(cardId);
      }
      const portfolioId = params.get('portfolioItemId')?.trim();
      if (portfolioId) {
        this.draftPortfolioItemId.set(portfolioId);
      }
      const intentParam = params.get('intent')?.trim() as ShowcaseAssetIntent | undefined;
      if (
        intentParam &&
        ['showcase', 'support', 'counter', 'paradox', 'summary'].includes(intentParam)
      ) {
        this.draftIntent = intentParam;
      }
      void this.refreshFeed();
    });
  }

  async refreshFeed(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.heroesApi.listFeed({
        tower: this.selectedTower() === 'ALL' ? undefined : this.selectedTower(),
        intent: this.selectedIntent() === 'ALL' ? undefined : this.selectedIntent(),
        category: this.selectedCategory(),
        heroId: this.filterHeroId() || undefined,
        search: this.searchQuery.trim() || undefined,
        limit: 50,
      });
      this.posts.set(list);
    } finally {
      this.loading.set(false);
    }
  }

  setTower(tower: 'ALL' | ArenaTower): void {
    this.selectedTower.set(tower);
    void this.refreshFeed();
  }

  setCategory(category: HeroFeedEventCategory): void {
    this.selectedCategory.set(category);
    void this.refreshFeed();
  }

  onMediaFilesPicked(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = Array.from(inputEl.files ?? []);
    inputEl.value = '';
    if (files.length === 0) return;

    const added: FeedQueuedMedia[] = files.map((file) => {
      const mimeType = file.type || 'application/octet-stream';
      const audio = isAudioMedia({ mimeType, filename: file.name });
      const image = !audio && isImageMedia({ mimeType, filename: file.name });
      return {
        id: `feed-media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        filename: file.name,
        mimeType,
        previewUrl: image ? URL.createObjectURL(file) : '',
        isAudio: audio,
        isImage: image,
      };
    });
    this.queuedMedia.update((list) => [...list, ...added]);
  }

  removeQueuedMedia(id: string): void {
    const item = this.queuedMedia().find((m) => m.id === id);
    if (item?.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(item.previewUrl);
    }
    this.queuedMedia.update((list) => list.filter((m) => m.id !== id));
  }

  clearHeroFilter(): void {
    this.filterHeroId.set('');
    void this.refreshFeed();
  }

  async publishPost(): Promise<void> {
    const queued = this.queuedMedia();
    const rawText = this.draftText.trim();
    const cardId = this.draftCardId().trim();
    const portfolioItemId = this.draftPortfolioItemId().trim();
    if (!rawText && queued.length === 0 && !cardId && !portfolioItemId) return;

    this.submitting.set(true);
    try {
      const heroId = this.profile.activeHeroId();
      const uploadedAttachments: HeroMediaAttachmentDto[] = [];
      const mediaAssetIds: string[] = [];

      for (const item of queued) {
        const res = await this.heroesApi.uploadMediaFile(item.file, {
          filename: item.filename,
          folderPath: `universe/characters/${heroId}/feed`,
          caption: this.draftTitle.trim() || item.filename,
          visibility: 'PUBLIC',
          tags: ['feed', `character:${heroId}`, item.isAudio ? 'music' : 'media'],
        });
        uploadedAttachments.push(res.attachment);
        if (res.attachment.mediaAssetId) {
          mediaAssetIds.push(res.attachment.mediaAssetId);
        }
        if (item.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }

      const cardTitle = cardId ? this.resolveCardTitle(cardId) : '';
      const portfolioTitle = portfolioItemId ? this.resolvePortfolioTitle(portfolioItemId) : '';
      const fallbackText = portfolioItemId
        ? `🗂️ Делюсь работой из портфолио: ${portfolioTitle}`
        : cardId
          ? `📜 Делюсь лор-историей: ${cardTitle}`
          : queued.some((q) => q.isAudio)
            ? `🎵 Новый трек в ленте: ${queued.map((q) => q.filename).join(', ')}`
            : `🖼️ Новые медиа в ленте: ${queued.map((q) => q.filename).join(', ')}`;

      await this.heroesApi.createPost({
        heroId,
        postType: this.draftPostType,
        intent: this.draftIntent,
        title: this.draftTitle.trim() || undefined,
        text: rawText || fallbackText,
        moodEmoji: this.draftMood || (queued.some((q) => q.isAudio) ? '🎵' : '✨'),
        vectorTag: this.draftVectorTag.trim() || undefined,
        mediaAssetIds: mediaAssetIds.length > 0 ? mediaAssetIds : undefined,
        mediaAttachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
        cardId: cardId || undefined,
        portfolioItemId: portfolioItemId || undefined,
      });
      this.draftTitle = '';
      this.draftText = '';
      this.draftVectorTag = '';
      this.draftCardId.set('');
      this.draftPortfolioItemId.set('');
      this.queuedMedia.set([]);
      await this.refreshFeed();
    } finally {
      this.submitting.set(false);
    }
  }

  async sendReply(parentPostId: string): Promise<void> {
    const text = this.replyDraft.trim();
    if (!text) return;
    this.submitting.set(true);
    try {
      await this.heroesApi.createPost({
        heroId: this.profile.activeHeroId(),
        parentPostId,
        postType: 'dialogue',
        intent: 'support',
        text,
      });
      this.replyDraft = '';
      this.activeReplyPostId.set(null);
      await this.refreshFeed();
    } finally {
      this.submitting.set(false);
    }
  }

  async toggleReaction(postId: string, emoji: string): Promise<void> {
    const res = await this.heroesApi.reactToPost(postId, this.profile.activeHeroId(), emoji);
    this.posts.update((list) => list.map((p) => (p.id === postId ? res.post : p)));
  }

  resolveCard(cardId?: string | null): CollectibleHeroCardDto | null {
    if (!cardId) return null;
    return this.cards().find((c) => c.id === cardId) ?? null;
  }

  resolveCardTitle(cardId?: string | null): string {
    if (!cardId) return '';
    return this.resolveCard(cardId)?.title ?? cardId;
  }

  resolvePortfolio(itemId?: string | null): HeroPortfolioItemDto | null {
    if (!itemId) return null;
    return this.portfolioItems().find((p) => p.id === itemId) ?? null;
  }

  resolvePortfolioTitle(itemId?: string | null): string {
    if (!itemId) return '';
    return this.resolvePortfolio(itemId)?.title ?? itemId;
  }
}
