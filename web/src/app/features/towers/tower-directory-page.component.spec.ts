import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TOWERS_SEED } from '@lemon/heroes-sdk';
import { TowerDirectoryPageComponent } from './tower-directory-page.component';

describe('TowerDirectoryPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TowerDirectoryPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads towers and pulls treasury balances from EconomyService into tower cards', async () => {
    const fixture = TestBed.createComponent(TowerDirectoryPageComponent);
    fixture.detectChanges();

    for (const profileReq of httpMock.match('/api/profiles')) {
      profileReq.flush([]);
    }
    const towersReq = httpMock.expectOne('/api/towers');
    const economyReq = httpMock.expectOne('/api/economy/towers');

    towersReq.flush(
      TOWERS_SEED.map((t) => ({
        ...t,
        counts: { heroes: 3, achievements: 1, assets: 2 },
      })),
    );
    economyReq.flush({
      available: true,
      updatedAt: '2026-12-13T10:00:00.000Z',
      items: [
        {
          towerElement: 'GENESIS',
          accountId: 'acc:emitter',
          ownerType: 'EMITTER',
          displayName: 'Казна Главного Эмитента',
          balances: { AP: 100, GAP: 1250, FP: 1000 },
          available: true,
          updatedAt: '2026-12-13T10:00:00.000Z',
        },
        {
          towerElement: 'FIRE',
          accountId: 'acc:tower:FIRE',
          ownerType: 'TOWER',
          displayName: 'Казна Башни Огня',
          balances: { AP: 5900, GAP: 500 },
          available: true,
          updatedAt: '2026-12-13T10:00:00.000Z',
        },
        {
          towerElement: 'WATER',
          accountId: 'acc:tower:WATER',
          ownerType: 'TOWER',
          displayName: 'Казна Башни Воды',
          balances: {},
          available: true,
          updatedAt: '2026-12-13T10:00:00.000Z',
        },
      ],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Казна Эмитента');
    expect(text).toContain('500');
    expect(text).toContain('GAP');
    expect(text).toContain('FP');
    expect(text).toContain('Казна пуста');
  });
});
