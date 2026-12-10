import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { HeroEditPageComponent } from './hero-edit-page.component';
import { HeroesApiService } from '../../../core/services/heroes-api.service';

describe('HeroEditPageComponent', () => {
  let fixture: ComponentFixture<HeroEditPageComponent>;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let heroesApiMock: {
    getHero: jasmine.Spy;
    updateHero: jasmine.Spy;
  };

  const mockHero = {
    id: 'actor-baron',
    handle: 'baron_hedonist',
    flowId: 'flow-actor-baron',
    name: 'Баррон из острова сокровищ',
    title: 'Гедонист & Гурман',
    category: 'MYTHIC' as const,
    categoryLabel: 'Персонаж',
    avatarIcon: 'baron',
    avatarImageUrl: null,
    accentColor: 'amber' as const,
    rankLabel: 'Ветеран Вкуса',
    quote: 'Хороший вечер строится вокруг вкуса!',
    paradoxPhilosophy: 'Наслаждение жизнью здесь и сейчас.',
    favoriteDesire: 'Крафтовый эль',
    affinities: ['крафт', 'кухня'],
    traits: { charisma: 90, analytical: 75, rebelVersus: 85 },
    voicePitch: 0.9,
    voiceRate: 0.95,
    sampleVoices: { support: 'Да!', counter: 'Нет!', paradox: 'Пир!' },
    isLead: false,
    voicesCount: 8,
  };

  beforeEach(async () => {
    paramMap$ = new BehaviorSubject(convertToParamMap({ actorId: 'baron_hedonist' }));
    heroesApiMock = {
      getHero: jasmine.createSpy('getHero').and.resolveTo(mockHero),
      updateHero: jasmine.createSpy('updateHero').and.callFake(async (_id, payload) => ({
        ...mockHero,
        ...payload,
      })),
    };

    await TestBed.configureTestingModule({
      imports: [HeroEditPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$.asObservable() } },
        { provide: HeroesApiService, useValue: heroesApiMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeroEditPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads hero settings and saves updated name, philosophy, and voice pitch', async () => {
    expect(heroesApiMock.getHero).toHaveBeenCalledWith('baron_hedonist');
    const comp = fixture.componentInstance;
    expect(comp.draft.name).toBe('Баррон из острова сокровищ');

    comp.draft.name = 'Фон Барон';
    comp.draft.paradoxPhilosophy = 'Обновлённое описание';
    comp.draft.voicePitch = 0.8;
    await comp.saveChanges();
    fixture.detectChanges();

    expect(heroesApiMock.updateHero).toHaveBeenCalledWith(
      'actor-baron',
      jasmine.objectContaining({
        name: 'Фон Барон',
        paradoxPhilosophy: 'Обновлённое описание',
        voicePitch: 0.8,
      }),
    );
    const banner = fixture.nativeElement.querySelector('[data-testid="hero-edit-saved-banner"]');
    expect(banner?.textContent).toContain('Настройки персонажа сохранены.');
  });
});
