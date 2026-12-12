import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ActorSkill } from '../../../core/models/showcase.models';
import { CharacterSkillsPanelComponent } from './character-skills-panel.component';

function makeSkill(index: number, category: ActorSkill['category'] = 'ENGINEERING'): ActorSkill {
  return {
    id: `skill-${index}`,
    name: `Навык ${index} с длинным названием для проверки компактной карточки`,
    category,
    level: ((index % 5) + 1) as ActorSkill['level'],
    description: `Подробное описание навыка ${index}, которое должно аккуратно обрезаться без поломки сетки.`,
    tags: ['tag1', 'tag2', 'tag3', 'tag4', 'tag5'],
    isPrimary: index <= 2,
  };
}

describe('CharacterSkillsPanelComponent', () => {
  let fixture: ComponentFixture<CharacterSkillsPanelComponent>;
  let component: CharacterSkillsPanelComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CharacterSkillsPanelComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(CharacterSkillsPanelComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('actorId', 'actor-yunosha');
    fixture.componentRef.setInput('actorName', 'Юноша');
  });

  it('renders up to 6 skills on a single 2x3 slide without pagination controls', () => {
    fixture.componentRef.setInput(
      'skills',
      Array.from({ length: 6 }, (_, i) => makeSkill(i + 1)),
    );
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const slides = el.querySelectorAll('[data-testid="skills-carousel-slide"]');
    const cards = el.querySelectorAll('[data-testid="hero-skill-card"]');

    expect(slides.length).toBe(1);
    expect(cards.length).toBe(6);
    expect(el.querySelector('[data-testid="skills-prev-slide-btn"]')).toBeNull();
    expect(el.querySelector('[data-testid="skills-next-slide-btn"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="skills-slide-dot"]').length).toBe(0);
  });

  it('chunks many skills into 2x3 slides (6 per slide) and navigates between slides', () => {
    const manySkills = [
      ...Array.from({ length: 8 }, (_, i) => makeSkill(i + 1, 'ENGINEERING')),
      ...Array.from({ length: 6 }, (_, i) => makeSkill(i + 9, 'STRATEGY')),
    ];
    fixture.componentRef.setInput('skills', manySkills);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const slides = el.querySelectorAll('[data-testid="skills-carousel-slide"]');
    const dots = el.querySelectorAll('[data-testid="skills-slide-dot"]');
    const counter = el.querySelector('[data-testid="skills-slide-counter"]');
    const prevBtn = el.querySelector('[data-testid="skills-prev-slide-btn"]') as HTMLButtonElement;
    const nextBtn = el.querySelector('[data-testid="skills-next-slide-btn"]') as HTMLButtonElement;

    expect(slides.length).toBe(3);
    expect(slides[0].querySelectorAll('[data-testid="hero-skill-card"]').length).toBe(6);
    expect(slides[1].querySelectorAll('[data-testid="hero-skill-card"]').length).toBe(6);
    expect(slides[2].querySelectorAll('[data-testid="hero-skill-card"]').length).toBe(2);
    expect(dots.length).toBe(3);
    expect(counter?.textContent?.trim()).toBe('Слайд 1 / 3');
    expect(prevBtn.disabled).toBeTrue();
    expect(nextBtn.disabled).toBeFalse();

    nextBtn.click();
    fixture.detectChanges();

    expect(counter?.textContent?.trim()).toBe('Слайд 2 / 3');
    expect(dots[1].getAttribute('aria-current')).toBe('true');
    expect(prevBtn.disabled).toBeFalse();

    (dots[2] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(counter?.textContent?.trim()).toBe('Слайд 3 / 3');
    expect(nextBtn.disabled).toBeTrue();
  });

  it('resets active slide to 0 when filtering by category', () => {
    const manySkills = [
      ...Array.from({ length: 7 }, (_, i) => makeSkill(i + 1, 'ENGINEERING')),
      ...Array.from({ length: 2 }, (_, i) => makeSkill(i + 8, 'DESIGN')),
    ];
    fixture.componentRef.setInput('skills', manySkills);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const nextBtn = el.querySelector('[data-testid="skills-next-slide-btn"]') as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="skills-slide-counter"]')?.textContent?.trim()).toBe('Слайд 2 / 2');

    component.selectCategory('DESIGN');
    fixture.detectChanges();

    expect(el.querySelectorAll('[data-testid="skills-carousel-slide"]').length).toBe(1);
    expect(el.querySelector('[data-testid="skills-slide-counter"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="hero-skill-card"]').length).toBe(2);
  });

  it('filters portfolio works when clicking a skill card and shows multi-skill synergy', () => {
    const s1 = makeSkill(1, 'DESIGN');
    const s2 = makeSkill(2, 'CRAFT');
    fixture.componentRef.setInput('skills', [s1, s2]);
    fixture.componentRef.setInput('portfolio', [
      {
        id: 'p1',
        heroId: 'actor-yunosha',
        slug: 'colossal-head',
        title: 'Колоссальная голова',
        subtitle: null,
        description: 'Монументальный портрет',
        workType: 'EXAMPLE',
        skillIds: [s1.id],
        assetIds: [],
        coverUrl: null,
        thumbnailUrl: null,
        mediaAssetId: null,
        era: null,
        style: null,
        prompt: null,
        resultUrl: null,
        tags: [],
        metrics: {},
        isFeatured: true,
        sortOrder: 1,
        visibility: 'PUBLIC',
        createdByProfileId: null,
        createdAt: '2026-12-12T00:00:00.000Z',
        updatedAt: '2026-12-12T00:00:00.000Z',
      },
      {
        id: 'p2',
        heroId: 'actor-yunosha',
        slug: 'character-synergy',
        title: 'Персонаж',
        subtitle: null,
        description: 'Синергия композиции и стиля',
        workType: 'SYNERGY',
        skillIds: [s1.id, s2.id],
        assetIds: [],
        coverUrl: null,
        thumbnailUrl: null,
        mediaAssetId: null,
        era: null,
        style: null,
        prompt: null,
        resultUrl: null,
        tags: [],
        metrics: {},
        isFeatured: false,
        sortOrder: 2,
        visibility: 'PUBLIC',
        createdByProfileId: null,
        createdAt: '2026-12-12T00:00:00.000Z',
        updatedAt: '2026-12-12T00:00:00.000Z',
      },
    ]);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('[data-testid="hero-portfolio-card"]').length).toBe(2);

    const skillCards = el.querySelectorAll('[data-testid="hero-skill-card"]');
    // s2 has higher level (3 > 2), so filteredSkills places s2 at index 0
    (skillCards[0] as HTMLElement).click();
    fixture.detectChanges();

    const filteredCards = el.querySelectorAll('[data-testid="hero-portfolio-card"]');
    expect(filteredCards.length).toBe(1);
    expect(filteredCards[0].textContent).toContain('Персонаж');
    expect(filteredCards[0].textContent).toContain('Синергия');
  });
});
