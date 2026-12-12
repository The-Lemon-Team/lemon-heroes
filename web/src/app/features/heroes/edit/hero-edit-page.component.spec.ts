import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { HeroEditPageComponent } from './hero-edit-page.component';
import { HeroesApiService } from '../../../core/services/heroes-api.service';
import { ProfileService } from '../../../core/services/profile.service';

describe('HeroEditPageComponent', () => {
  let fixture: ComponentFixture<HeroEditPageComponent>;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let heroesApiMock: {
    heroes: ReturnType<typeof signal<any[]>>;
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
    guildRank: 'ADEPT' as const,
    rankLabel: 'Адепт',
    quote: 'Хороший вечер строится вокруг вкуса!',
    paradoxPhilosophy: 'Наслаждение жизнью здесь и сейчас.',
    favoriteDesire: 'Крафтовый эль',
    affinities: ['крафт', 'кухня'],
    sampleVoices: { support: 'Да!', counter: 'Нет!', paradox: 'Пир!' },
    isLead: false,
  };

  beforeEach(async () => {
    paramMap$ = new BehaviorSubject(convertToParamMap({ actorId: 'baron_hedonist' }));
    heroesApiMock = {
      heroes: signal([mockHero]),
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
        {
          provide: ProfileService,
          useValue: {
            activeProfileId: signal('prof-admin'),
            profiles: signal([{ id: 'prof-admin', handle: 'admin', displayName: 'Admin', playerType: 'HUMAN', isAdmin: true }]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeroEditPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads hero settings and saves updated name, philosophy, guildRank, and rankComment', async () => {
    expect(heroesApiMock.getHero).toHaveBeenCalledWith('baron_hedonist');
    const comp = fixture.componentInstance;
    expect(comp.draft.name).toBe('Баррон из острова сокровищ');

    comp.draft.name = 'Фон Барон';
    comp.draft.paradoxPhilosophy = 'Обновлённое описание';
    comp.draft.guildRank = 'MASTER';
    comp.draft.rankComment = 'Назначен гейм-мастером GENESIS';
    await comp.saveChanges();
    fixture.detectChanges();

    expect(heroesApiMock.updateHero).toHaveBeenCalledWith(
      'actor-baron',
      jasmine.objectContaining({
        name: 'Фон Барон',
        paradoxPhilosophy: 'Обновлённое описание',
        guildRank: 'MASTER',
        rankComment: 'Назначен гейм-мастером GENESIS',
      }),
    );
    const banner = fixture.nativeElement.querySelector('[data-testid="hero-edit-saved-banner"]');
    expect(banner?.textContent).toContain('Настройки персонажа сохранены.');
  });
});
