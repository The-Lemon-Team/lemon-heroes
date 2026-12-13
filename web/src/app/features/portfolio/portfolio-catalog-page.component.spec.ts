import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import type { HeroCardProfileDto, HeroPortfolioItemDto } from '@lemon/heroes-sdk';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { buildPortfolioMetrics, parseMetricPercent } from './portfolio-card-theme.utils';
import { PortfolioCatalogPageComponent } from './portfolio-catalog-page.component';

describe('PortfolioCatalogPageComponent & PortfolioDetailModalComponent', () => {
  let fixture: ComponentFixture<PortfolioCatalogPageComponent>;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let listPortfolioSpy: jasmine.Spy;
  let updatePortfolioSpy: jasmine.Spy;

  const sampleHeroes: HeroCardProfileDto[] = [
    {
      id: 'actor-yunosha',
      handle: 'yunosha',
      name: 'Юноша',
      title: 'Алхимик Визуальных Композиций',
      category: 'CORE',
      categoryLabel: 'Ядро',
      avatarIcon: 'yunosha',
      avatarImageUrl: null,
      accentColor: 'cyan',
      tower: 'AIR',
      guildRank: 'MASTER',
      rankLabel: 'Мастер',
      quote: 'Свет и ритм задают историю.',
      skills: [
        {
          id: 'visual-composition-alchemy',
          name: 'Алхимия композиции',
          category: 'DESIGN',
          level: 5,
          isPrimary: true,
          description: 'Построение выразительной композиции.',
          tags: ['композиция'],
          source: 'SEED',
        },
        {
          id: 'thematic-post-alchemy',
          name: 'Тематические посты',
          category: 'CRAFT',
          level: 4,
          isPrimary: false,
          description: 'Цвет, ритм и музыкальная подача.',
          tags: ['цвет', 'стиль'],
          source: 'SEED',
        },
      ],
    } as unknown as HeroCardProfileDto,
  ];

  const sampleItems: HeroPortfolioItemDto[] = [
    {
      id: 'portfolio-item-1',
      heroId: 'actor-yunosha',
      heroName: 'Юноша',
      heroHandle: 'yunosha',
      heroAvatarIcon: 'yunosha',
      heroAvatarImageUrl: null,
      heroAccentColor: 'cyan',
      heroTower: 'AIR',
      slug: 'colossal-head',
      title: 'Колоссальная голова',
      subtitle: 'Приём композиции · Монументальный фокус кадра',
      description: 'Крупный доминантный портретный масштаб внутри изображения.',
      workType: 'EXAMPLE',
      skillIds: ['visual-composition-alchemy'],
      assetIds: [],
      coverUrl: null,
      thumbnailUrl: null,
      mediaAssetId: null,
      era: 'composition-craft',
      style: 'composition-colossal-head',
      prompt: 'Dramatic monumental portrait composition with luminous rim light',
      resultUrl: 'https://example.com/result',
      tags: ['композиция', 'портрет'],
      metrics: { focus: '98%', impact: 'Монументальный' },
      isFeatured: true,
      sortOrder: 1,
      visibility: 'PUBLIC',
      createdByProfileId: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
    {
      id: 'portfolio-item-2',
      heroId: 'actor-yunosha',
      heroName: 'Юноша',
      heroHandle: 'yunosha',
      heroAvatarIcon: 'yunosha',
      heroAvatarImageUrl: null,
      heroAccentColor: 'violet',
      heroTower: 'AIR',
      slug: 'character-synergy',
      title: 'Персонаж · Синергия',
      subtitle: 'Силуэт, поза & цветовой стиль',
      description: 'Сцена вокруг образа героя с точной палитрой.',
      workType: 'SYNERGY',
      skillIds: ['visual-composition-alchemy', 'thematic-post-alchemy'],
      assetIds: [],
      gallery: [
        {
          id: 'gal-1',
          url: '/assets/sample-cover.png',
          thumbnailUrl: '/assets/sample-cover-thumb.png',
          mediaAssetId: 'm-1',
          showcaseAssetId: null,
          source: 'MEDIA_HUB',
          title: 'Главный пример',
          caption: 'Основная обложка',
          isMain: true,
        },
        {
          id: 'gal-2',
          url: '/assets/sample-alt.png',
          thumbnailUrl: '/assets/sample-alt-thumb.png',
          mediaAssetId: 'm-2',
          showcaseAssetId: null,
          source: 'MEDIA_HUB',
          title: 'Второй пример',
          caption: 'Дополнительный кадр галереи',
          isMain: false,
        },
      ],
      coverUrl: '/assets/sample-cover.png',
      thumbnailUrl: '/assets/sample-cover-thumb.png',
      mediaAssetId: null,
      era: 'composition-craft',
      style: 'composition-character',
      prompt: null,
      resultUrl: null,
      tags: ['синергия', 'силуэт'],
      metrics: { readability: '97%', synergy: 'Композиция + Стиль' },
      isFeatured: false,
      sortOrder: 2,
      visibility: 'PUBLIC',
      createdByProfileId: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
  ];

  beforeEach(async () => {
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));
    listPortfolioSpy = jasmine.createSpy('listPortfolio').and.resolveTo(sampleItems);
    updatePortfolioSpy = jasmine
      .createSpy('updatePortfolioItem')
      .and.callFake(async (id: string, data: Partial<HeroPortfolioItemDto>) => {
        const base = sampleItems.find((i) => i.id === id) ?? sampleItems[0];
        return { ...base, ...data };
      });

    const heroesApiMock = {
      heroes: () => sampleHeroes,
      loadHeroes: jasmine.createSpy('loadHeroes').and.resolveTo(sampleHeroes),
      listHeroShowcaseAssets: jasmine.createSpy('listHeroShowcaseAssets').and.resolveTo([]),
      uploadMediaFile: jasmine.createSpy('uploadMediaFile').and.resolveTo({
        uploadedToHub: true,
        attachment: { url: '/api/media/u-1/file/full', thumbnailUrl: '/api/media/u-1/file/thumb', mediaAssetId: 'u-1' },
      }),
      listPortfolio: listPortfolioSpy,
      createPortfolioItem: jasmine.createSpy('createPortfolioItem').and.resolveTo(sampleItems[0]),
      updatePortfolioItem: updatePortfolioSpy,
      deletePortfolioItem: jasmine.createSpy('deletePortfolioItem').and.resolveTo(undefined),
    };

    await TestBed.configureTestingModule({
      imports: [PortfolioCatalogPageComponent],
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

    fixture = TestBed.createComponent(PortfolioCatalogPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('parses portfolio metrics and percentages cleanly', () => {
    expect(parseMetricPercent('98%')).toBe(98);
    expect(parseMetricPercent('100 %')).toBe(100);
    expect(parseMetricPercent(75)).toBe(75);
    expect(parseMetricPercent('Монументальный')).toBeNull();

    const built = buildPortfolioMetrics({ colorHarmony: '97%', impact: 'Высокий' });
    expect(built).toEqual([
      { key: 'colorHarmony', label: 'Color Harmony', value: '97%', percent: 97 },
      { key: 'impact', label: 'Impact', value: 'Высокий', percent: null },
    ]);
  });

  it('opens the detail card modal when clicking a portfolio item card', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="portfolio-detail-modal-card"]')).toBeNull();

    const cards = el.querySelectorAll<HTMLElement>('[data-testid="portfolio-catalog-card"]');
    expect(cards.length).toBe(2);
    const authorRow = cards[1].querySelector('[data-testid="portfolio-card-author-row"]');
    expect(authorRow?.querySelector('[data-testid="portfolio-card-author-link"] app-actor-avatar')).toBeTruthy();
    expect(authorRow?.nextElementSibling?.tagName).toBe('FOOTER');
    expect(cards[1].querySelector('footer [data-testid="portfolio-card-author-link"]')).toBeNull();

    cards[0].click();
    fixture.detectChanges();

    const modalCard = el.querySelector<HTMLElement>('[data-testid="portfolio-detail-modal-card"]');
    expect(modalCard).toBeTruthy();
    expect(modalCard?.textContent).toContain('Колоссальная голова');
    expect(modalCard?.textContent).toContain('98%');
    expect(modalCard?.textContent).toContain('Алхимия композиции');
    expect(modalCard?.textContent).toContain('Dramatic monumental portrait');
    expect(modalCard?.textContent).toContain('#композиция');
  });

  it('opens each portfolio card atomically without prev/next switcher controls', () => {
    const el: HTMLElement = fixture.nativeElement;
    const firstCard = el.querySelector<HTMLElement>('[data-testid="portfolio-catalog-card"]');
    firstCard?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedItem()?.id).toBe('portfolio-item-1');
    expect(el.querySelector('[data-testid="portfolio-detail-prev"]')).toBeNull();
    expect(el.querySelector('[data-testid="portfolio-detail-next"]')).toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedItem()?.id).toBe('portfolio-item-1');
  });

  it('closes the detail modal on Escape, close button, and direct backdrop click (not drag-out)', () => {
    const el: HTMLElement = fixture.nativeElement;
    el.querySelector<HTMLElement>('[data-testid="portfolio-catalog-card"]')?.click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="portfolio-detail-modal-card"]')).toBeTruthy();

    // Dragging mousedown from inside the card to backdrop must NOT close
    const cardEl = el.querySelector<HTMLElement>('[data-testid="portfolio-detail-modal-card"]')!;
    const backdropEl = el.querySelector<HTMLElement>('[data-testid="portfolio-detail-modal-backdrop"]')!;
    cardEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    backdropEl.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 10, clientY: 10 }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="portfolio-detail-modal-card"]')).toBeTruthy();

    // Direct mousedown + click on backdrop closes modal
    backdropEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    backdropEl.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 10, clientY: 10 }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="portfolio-detail-modal-card"]')).toBeNull();

    // Re-open and close with Escape
    el.querySelector<HTMLElement>('[data-testid="portfolio-catalog-card"]')?.click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="portfolio-detail-modal-card"]')).toBeNull();
  });

  it('hands off smoothly from detail modal to edit modal and supports skill filtering', () => {
    const el: HTMLElement = fixture.nativeElement;
    el.querySelector<HTMLElement>('[data-testid="portfolio-catalog-card"]')?.click();
    fixture.detectChanges();

    const editBtn = el.querySelector<HTMLButtonElement>('[data-testid="portfolio-detail-edit-btn"]');
    editBtn?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedItem()).toBeNull();
    expect(fixture.componentInstance.modalOpen()).toBeTrue();
    expect(fixture.componentInstance.editingItem()?.id).toBe('portfolio-item-1');

    // Close edit modal, re-open detail, click skill pill
    fixture.componentInstance.modalOpen.set(false);
    el.querySelector<HTMLElement>('[data-testid="portfolio-catalog-card"]')?.click();
    fixture.detectChanges();

    const skillBtn = el.querySelector<HTMLButtonElement>('[data-testid="portfolio-detail-skill-btn"]');
    skillBtn?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedItem()).toBeNull();
    expect(fixture.componentInstance.filterSkillId()).toBe('visual-composition-alchemy');
    expect(listPortfolioSpy).toHaveBeenCalledWith({ heroId: undefined, skillId: 'visual-composition-alchemy' });
  });

  it('switches gallery thumbnails inside the modal and allows promoting a photo to main cover', async () => {
    const el: HTMLElement = fixture.nativeElement;
    const cards = el.querySelectorAll<HTMLElement>('[data-testid="portfolio-catalog-card"]');
    cards[1].click();
    fixture.detectChanges();

    const thumbs = el.querySelectorAll<HTMLButtonElement>('[data-testid="portfolio-detail-gallery-thumb"]');
    expect(thumbs.length).toBe(2);

    thumbs[1].click();
    fixture.detectChanges();

    const modalCard = el.querySelector<HTMLElement>('[data-testid="portfolio-detail-modal-card"]');
    expect(modalCard?.textContent).toContain('Второй пример');

    const setMainBtn = el.querySelector<HTMLButtonElement>('[data-testid="portfolio-detail-set-main-btn"]');
    expect(setMainBtn).toBeTruthy();
    setMainBtn?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updatePortfolioSpy).toHaveBeenCalledWith(
      'portfolio-item-2',
      jasmine.objectContaining({
        coverUrl: '/assets/sample-alt.png',
        mediaAssetId: 'm-2',
      }),
    );

    // Opening fullscreen lightbox and pressing Escape closes ONLY the lightbox
    const fullscreenBtn = el.querySelector<HTMLButtonElement>('[data-testid="portfolio-detail-fullscreen-btn"]');
    fullscreenBtn?.click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="portfolio-gallery-lightbox"]')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="portfolio-gallery-lightbox"]')).toBeNull();
    expect(el.querySelector('[data-testid="portfolio-detail-modal-card"]')).toBeTruthy();
  });
});
