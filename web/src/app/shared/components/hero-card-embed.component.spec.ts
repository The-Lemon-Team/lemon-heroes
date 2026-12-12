import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { CollectibleHeroCardDto } from '@lemon/heroes-sdk';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { ProfileService } from '../../core/services/profile.service';
import { HeroFeedPageComponent } from '../../features/feed/hero-feed-page.component';
import { HeroCardEmbedComponent } from './hero-card-embed.component';

describe('HeroCardEmbedComponent & HeroFeedPageComponent cardId flow', () => {
  const decisionCard: CollectibleHeroCardDto = {
    id: 'card-professor-four-towers',
    heroId: 'actor-professor',
    heroName: 'Профессор Разум',
    heroAvatarIcon: 'professor',
    slug: 'professor-four-towers',
    title: 'Профессор Разум · Квадратная История 4 Башен',
    subtitle: 'Decision Card · Строгие Инварианты',
    description: 'Проверка архитектурной чистоты и двойного учёта.',
    cardType: 'DECISION',
    rarity: 'EPIC',
    era: 'canonical',
    intent: 'counter',
    tower: 'FIRE',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'architectural-blueprint',
    tags: [],
    stats: { analytical: 98 },
    visibility: 'PUBLIC',
    createdByProfileId: null,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  };

  it('renders card metadata and removable button in HeroCardEmbedComponent', () => {
    const embedFixture = TestBed.configureTestingModule({
      imports: [HeroCardEmbedComponent],
      providers: [provideRouter([])],
    }).createComponent(HeroCardEmbedComponent);

    embedFixture.componentRef.setInput('card', decisionCard);
    embedFixture.componentRef.setInput('removable', true);
    embedFixture.detectChanges();

    const el: HTMLElement = embedFixture.nativeElement;
    expect(el.textContent).toContain('Миф · Путь');
    expect(el.textContent).toContain('Эпическая');
    expect(el.textContent).toContain(decisionCard.title);
    expect(el.textContent).toContain('Проверка архитектурной чистоты');

    const removeSpy = jasmine.createSpy('remove');
    embedFixture.componentInstance.remove.subscribe(removeSpy);
    const btn = el.querySelector('button[aria-label="Убрать карточку из поста"]') as HTMLButtonElement;
    btn.click();
    expect(removeSpy).toHaveBeenCalled();
  });

  it('preselects draftCardId and draftIntent from /feed?cardId=...&intent=... and renders card embed in posts', async () => {
    const queryParamMap$ = new BehaviorSubject(
      convertToParamMap({ cardId: decisionCard.id, intent: 'counter' }),
    );
    const heroesApiMock = {
      heroes: () => [],
      loadHeroes: jasmine.createSpy('loadHeroes').and.resolveTo([]),
      listCards: jasmine.createSpy('listCards').and.resolveTo([decisionCard]),
      listPortfolio: jasmine.createSpy('listPortfolio').and.resolveTo([]),
      listFeed: jasmine.createSpy('listFeed').and.resolveTo([
        {
          id: 'post-1',
          heroId: 'actor-professor',
          heroName: 'Профессор Разум',
          heroHandle: 'professor_reason',
          heroAvatarIcon: 'professor',
          heroAccentColor: 'cyan',
          postType: 'thought',
          intent: 'counter',
          text: 'Проверяем инварианты!',
          tags: [],
          mediaAttachments: [],
          cardId: decisionCard.id,
          reactions: [],
          repliesCount: 0,
          isPinned: false,
          createdAt: '2026-12-11T08:00:00.000Z',
        },
      ]),
    };

    const profileMock = {
      activeHeroId: () => 'actor-alisa',
      setActiveHero: jasmine.createSpy('setActiveHero'),
    };

    await TestBed.resetTestingModule()
      .configureTestingModule({
        imports: [HeroFeedPageComponent],
        providers: [
          provideRouter([]),
          { provide: ActivatedRoute, useValue: { queryParamMap: queryParamMap$.asObservable() } },
          { provide: HeroesApiService, useValue: heroesApiMock },
          { provide: ProfileService, useValue: profileMock },
        ],
      })
      .compileComponents();

    const feedFixture: ComponentFixture<HeroFeedPageComponent> =
      TestBed.createComponent(HeroFeedPageComponent);
    feedFixture.detectChanges();
    await feedFixture.whenStable();
    feedFixture.detectChanges();

    expect(feedFixture.componentInstance.draftCardId()).toBe(decisionCard.id);
    expect(feedFixture.componentInstance.draftIntent).toBe('counter');
    const embeds = feedFixture.nativeElement.querySelectorAll('[data-testid="hero-card-embed"]');
    expect(embeds.length).toBe(2); // 1 in composer preview + 1 in post-1
  });
});
