import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StudioPromptEntryDto, StudioPromptsPageDto } from '@lemon/heroes-sdk';
import { CharacterShowcaseService } from '../../core/services/character-showcase.service';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { AssetStudioPageComponent } from './asset-studio-page.component';

describe('AssetStudioPageComponent', () => {
  let fixture: ComponentFixture<AssetStudioPageComponent>;
  let listStudioPromptsPageSpy: jasmine.Spy;

  const makePrompt = (index: number): StudioPromptEntryDto => ({
    id: `prompt-asset-${index}`,
    heroId: index % 2 === 0 ? 'actor-alisa' : 'actor-yunosha',
    heroName: index % 2 === 0 ? 'Алиса' : 'Юноша',
    heroHandle: index % 2 === 0 ? 'alisa_quantum' : 'yunosha_vibe',
    heroAvatarIcon: index % 2 === 0 ? 'alisa' : 'yunosha',
    heroAvatarImageUrl: index % 2 === 0 ? '/avatars/alisa.png' : '/avatars/yunosha.jpg',
    tower: index % 2 === 0 ? 'EARTH' : 'AIR',
    title: `Промпт #${index}`,
    prompt: `Prompt body #${index}`,
    style: 'Arcane',
    slot: index === 1 ? 'CARD_PROMPT' : 'HERO_BANNER',
    resultUrl: index === 1 ? null : '/avatars/alisa.png',
    resultThumbnailUrl: index === 1 ? null : '/avatars/alisa.png',
    resultMimeType: index === 1 ? null : 'image/png',
    usageCount: index,
    source: index === 1 ? 'PROMPT_LIBRARY' : 'SHOWCASE_ASSET',
    createdAt: '2026-12-10T00:00:00.000Z',
  });

  const allPrompts = Array.from({ length: 15 }, (_, idx) => makePrompt(idx));

  beforeEach(async () => {
    listStudioPromptsPageSpy = jasmine
      .createSpy('listStudioPromptsPage')
      .and.callFake(async (q?: { limit?: number; offset?: number; heroId?: string }): Promise<StudioPromptsPageDto> => {
        const filtered =
          q?.heroId && q.heroId !== 'all'
            ? allPrompts.filter((p) => p.heroId === q.heroId)
            : allPrompts;
        const limit = q?.limit ?? 12;
        const offset = q?.offset ?? 0;
        const items = filtered.slice(offset, offset + limit);
        return {
          items,
          total: filtered.length,
          limit,
          offset,
          hasMore: offset + items.length < filtered.length,
        };
      });

    const heroesApiMock = {
      heroes: () => [],
      loadHeroes: jasmine.createSpy('loadHeroes').and.resolveTo([]),
      listStudioPromptsPage: listStudioPromptsPageSpy,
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
    expect(cards.length).toBe(12);
    expect(el.textContent).not.toContain('В загрузчик');
    expect(cards[0].textContent).not.toContain('Копировать');

    const heroLink = cards[0].querySelector('a') as HTMLAnchorElement;
    heroLink.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.previewAsset()).toBeNull();

    // Card #1 has resultUrl: null
    cards[1].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.previewAsset()?.id).toBe('prompt-asset-1');
    const copyPromptBtn = el.querySelector('[data-testid="asset-preview-copy-prompt-btn"]');
    expect(copyPromptBtn).toBeTruthy();
    expect(el.textContent).toContain('Prompt body #1');
  });

  it('paginates prompts across pages and resets to page 1 when filter changes', async () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="studio-prompts-total"]')?.textContent).toContain('15');
    expect(el.querySelector('[data-testid="pagination-controls"]')?.textContent).toContain(
      'Показано 1–12 из 15',
    );

    const page2Btn = el.querySelector('[data-testid="pagination-page-2"]') as HTMLButtonElement;
    expect(page2Btn).toBeTruthy();
    page2Btn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.currentPage()).toBe(2);
    expect(fixture.componentInstance.prompts().length).toBe(3);
    expect(el.querySelector('[data-testid="pagination-controls"]')?.textContent).toContain(
      'Показано 13–15 из 15',
    );

    fixture.componentInstance.promptFilterHeroId = 'actor-yunosha';
    fixture.componentInstance.onFilterChange();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.currentPage()).toBe(1);
    expect(listStudioPromptsPageSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ heroId: 'actor-yunosha', offset: 0 }),
    );
  });
});
