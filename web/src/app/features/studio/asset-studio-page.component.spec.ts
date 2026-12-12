import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StudioPromptEntryDto } from '@lemon/heroes-sdk';
import { CharacterShowcaseService } from '../../core/services/character-showcase.service';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { AssetStudioPageComponent } from './asset-studio-page.component';

describe('AssetStudioPageComponent', () => {
  let fixture: ComponentFixture<AssetStudioPageComponent>;

  const samplePrompts: StudioPromptEntryDto[] = [
    {
      id: 'prompt-asset-1',
      heroId: 'actor-alisa',
      heroName: 'Алиса',
      heroHandle: 'alisa_quantum',
      heroAvatarIcon: 'alisa',
      heroAvatarImageUrl: '/avatars/alisa.png',
      tower: 'EARTH',
      title: 'Алиса · Облачка',
      prompt: 'Arcane stylized clouds over forest',
      style: 'arcane-cartoon',
      slot: 'HERO_BANNER',
      resultUrl: '/avatars/alisa.png',
      resultThumbnailUrl: '/avatars/alisa.png',
      resultMimeType: 'image/png',
      usageCount: 3,
      source: 'SHOWCASE_ASSET',
      createdAt: '2026-12-10T00:00:00.000Z',
    },
    {
      id: 'lib-card-actor-yunosha',
      heroId: 'actor-yunosha',
      heroName: 'Юноша',
      heroHandle: 'yunosha_vibe',
      heroAvatarIcon: 'yunosha',
      heroAvatarImageUrl: '/avatars/yunosha.jpg',
      tower: 'AIR',
      title: 'Юноша · Карточка',
      prompt: 'Yunosha standing on an airy sky-terrace',
      style: 'Arcane',
      slot: 'CARD_PROMPT',
      resultUrl: null,
      resultThumbnailUrl: null,
      resultMimeType: null,
      usageCount: 0,
      source: 'PROMPT_LIBRARY',
      createdAt: '2026-11-29T00:00:00.000Z',
    },
  ];

  beforeEach(async () => {
    const heroesApiMock = {
      heroes: () => [],
      loadHeroes: jasmine.createSpy('loadHeroes').and.resolveTo([]),
      listStudioPrompts: jasmine.createSpy('listStudioPrompts').and.resolveTo(samplePrompts),
    };
    const showcaseMock = {
      addAssetsBatch: jasmine.createSpy('addAssetsBatch').and.resolveTo([]),
      updateAsset: jasmine.createSpy('updateAsset').and.resolveTo({}),
    };

    await TestBed.configureTestingModule({
      imports: [AssetStudioPageComponent],
      providers: [
        provideRouter([]),
        { provide: HeroesApiService, useValue: heroesApiMock },
        { provide: CharacterShowcaseService, useValue: showcaseMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AssetStudioPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('removes card-level Copy and Uploader buttons and opens modal on clicking the entire card', () => {
    const el: HTMLElement = fixture.nativeElement;
    const cards = Array.from(
      el.querySelectorAll('[data-testid="studio-prompt-card"]'),
    ) as HTMLElement[];
    expect(cards.length).toBe(2);
    expect(el.textContent).not.toContain('В загрузчик');
    expect(cards[0].textContent).not.toContain('Копировать');

    // Clicking hero link inside card should not open modal
    const heroLink = cards[0].querySelector('a') as HTMLAnchorElement;
    heroLink.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.previewAsset()).toBeNull();

    // Clicking card opens preview modal even for entries without resultUrl
    cards[1].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.previewAsset()?.id).toBe('lib-card-actor-yunosha');
    const copyPromptBtn = el.querySelector('[data-testid="asset-preview-copy-prompt-btn"]');
    expect(copyPromptBtn).toBeTruthy();
    expect(el.textContent).toContain('Yunosha standing on an airy sky-terrace');
  });
});
