import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { CollectibleHeroCardDto } from '@lemon/heroes-sdk';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { CardStorePageComponent } from './card-store-page.component';

describe('CardStorePageComponent', () => {
  let fixture: ComponentFixture<CardStorePageComponent>;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const sampleCards: CollectibleHeroCardDto[] = [
    {
      id: 'card-professor-four-towers',
      heroId: 'actor-professor',
      heroName: 'Профессор Разум',
      heroAvatarIcon: 'professor',
      slug: 'professor-four-towers',
      title: 'Профессор Разум · Квадратная История 4 Башен',
      subtitle: 'Decision Card · Строгие Инварианты',
      description: 'Карта решения для проверки архитектурной чистоты.',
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
      tags: ['professor', 'invariants'],
      stats: { analytical: 98, invariants: 100 },
      visibility: 'PUBLIC',
      isFeatured: true,
      createdByProfileId: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
    {
      id: 'card-easy-cyberpunk-era',
      heroId: 'actor-easy',
      heroName: 'Easy (Изи)',
      heroAvatarIcon: 'easy',
      slug: 'easy-lemon-warrior',
      title: 'Easy · LEMON WARRIOR',
      subtitle: 'Cyber Operative',
      description: 'Киберпанк-скин.',
      cardType: 'ERA',
      rarity: 'MYTHIC',
      era: 'cyberpunk',
      intent: 'showcase',
      tower: 'AIR',
      artworkUrl: null,
      thumbnailUrl: null,
      mediaAssetId: null,
      prompt: null,
      style: 'arcane-cyberpunk',
      tags: ['easy'],
      stats: { firepower: 95 },
      visibility: 'PUBLIC',
      isFeatured: true,
      createdByProfileId: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
  ];

  beforeEach(async () => {
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));
    const heroesApiMock = {
      heroes: () => [],
      loadHeroes: jasmine.createSpy('loadHeroes').and.resolveTo([]),
      listCards: jasmine.createSpy('listCards').and.resolveTo(sampleCards),
      createCard: jasmine.createSpy('createCard').and.resolveTo(sampleCards[0]),
    };

    await TestBed.configureTestingModule({
      imports: [CardStorePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParamMap$.asObservable(),
            snapshot: { queryParamMap: convertToParamMap({}) },
          },
        },
        { provide: HeroesApiService, useValue: heroesApiMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CardStorePageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('renders stats and a Post with Card link carrying cardId and intent queryParams', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Принципы (DECISION)');
    expect(el.textContent).toContain('analytical: 98');
    expect(el.textContent).toContain('invariants: 100');

    const postBtn = el.querySelector('[data-testid="card-post-with-card-btn"]') as HTMLAnchorElement | null;
    expect(postBtn).toBeTruthy();
    expect(postBtn?.getAttribute('href')).toContain('cardId=card-professor-four-towers');
    expect(postBtn?.getAttribute('href')).toContain('intent=counter');
  });

  it('filters visibleCards live via searchQuery signal and unifies ERA under SKIN tab', () => {
    const comp = fixture.componentInstance;
    expect(comp.visibleCards().length).toBe(2);

    comp.selectedType.set('SKIN');
    fixture.detectChanges();
    expect(comp.visibleCards().map((c) => c.id)).toEqual(['card-easy-cyberpunk-era']);

    comp.selectedType.set('ALL');
    comp.searchQuery.set('несуществующий');
    fixture.detectChanges();
    expect(comp.visibleCards().length).toBe(0);

    comp.searchQuery.set('инвариант');
    fixture.detectChanges();
    expect(comp.visibleCards().length).toBe(1);
  });
});
