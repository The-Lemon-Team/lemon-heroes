import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type {
  ArenaTower,
  CollectibleHeroCardDto,
  HeroPostDto,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { ProfileService } from '../../core/services/profile.service';
import { getAccentPillClasses, TOWER_META } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';

@Component({
  selector: 'app-hero-feed-page',
  standalone: true,
  imports: [FormsModule, RouterLink, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-feed-page.component.html',
})
export class HeroFeedPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly profile = inject(ProfileService);
  protected readonly getAccentPillClasses = getAccentPillClasses;
  protected readonly towerMeta = TOWER_META;

  readonly posts = signal<HeroPostDto[]>([]);
  readonly cards = signal<CollectibleHeroCardDto[]>([]);
  readonly loading = signal<boolean>(false);
  readonly submitting = signal<boolean>(false);
  readonly selectedTower = signal<'ALL' | ArenaTower>('ALL');
  readonly selectedIntent = signal<'ALL' | ShowcaseAssetIntent>('ALL');
  readonly filterHeroId = signal<string>('');
  readonly activeReplyPostId = signal<string | null>(null);
  searchQuery = '';

  draftTitle = '';
  draftText = '';
  draftIntent: ShowcaseAssetIntent = 'showcase';
  draftPostType: 'thought' | 'action' | 'proposal' = 'thought';
  draftMood = '✨';
  draftVectorTag = '';
  draftCardId = '';
  replyDraft = '';

  readonly quickEmojis = ['❤️', '🔥', '⚡', '🧠', '🌿'];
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

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    void this.heroesApi.listCards().then((c) => this.cards.set(c)).catch(() => undefined);
    this.route.queryParamMap.subscribe((params) => {
      this.filterHeroId.set(params.get('heroId') || '');
      void this.refreshFeed();
    });
  }

  async refreshFeed(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.heroesApi.listFeed({
        tower: this.selectedTower() === 'ALL' ? undefined : this.selectedTower(),
        intent: this.selectedIntent() === 'ALL' ? undefined : this.selectedIntent(),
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

  clearHeroFilter(): void {
    this.filterHeroId.set('');
    void this.refreshFeed();
  }

  async publishPost(): Promise<void> {
    const text = this.draftText.trim();
    if (!text) return;
    this.submitting.set(true);
    try {
      await this.heroesApi.createPost({
        heroId: this.profile.activeHeroId(),
        postType: this.draftPostType,
        intent: this.draftIntent,
        title: this.draftTitle.trim() || undefined,
        text,
        moodEmoji: this.draftMood || '✨',
        vectorTag: this.draftVectorTag.trim() || undefined,
        cardId: this.draftCardId || undefined,
      });
      this.draftTitle = '';
      this.draftText = '';
      this.draftVectorTag = '';
      this.draftCardId = '';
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

  resolveCardTitle(cardId?: string | null): string {
    if (!cardId) return '';
    return this.cards().find((c) => c.id === cardId)?.title ?? cardId;
  }
}
