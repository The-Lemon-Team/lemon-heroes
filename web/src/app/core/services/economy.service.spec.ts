import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EconomyService } from './economy.service';

describe('EconomyService', () => {
  let service: EconomyService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EconomyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads all tower balances into signals and serves them by TowerElement', async () => {
    const promise = service.loadTowerBalances();
    const req = httpMock.expectOne((r) => r.url.endsWith('/economy/towers'));
    expect(req.request.method).toBe('GET');

    req.flush({
      available: true,
      updatedAt: '2026-12-13T10:00:00.000Z',
      items: [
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
          towerElement: 'GENESIS',
          accountId: 'acc:emitter',
          ownerType: 'EMITTER',
          displayName: 'Казна Главного Эмитента',
          balances: { AP: 100, GAP: 1250, FP: 1000 },
          available: true,
          updatedAt: '2026-12-13T10:00:00.000Z',
        },
      ],
    });

    await promise;

    expect(service.available()).toBeTrue();
    expect(service.loadingTowers()).toBeFalse();
    expect(service.getTowerBalance('FIRE')?.balances).toEqual({ AP: 5900, GAP: 500 });
    expect(service.getTowerBalance('GENESIS')?.ownerType).toBe('EMITTER');
  });

  it('loads a single tower balance with optional refresh param and merges into cache', async () => {
    const promise = service.loadTowerBalance('fire', { refresh: true });
    const req = httpMock.expectOne((r) => r.url.endsWith('/economy/towers/fire'));
    expect(req.request.params.get('refresh')).toBe('true');

    req.flush({
      towerElement: 'FIRE',
      accountId: 'acc:tower:FIRE',
      ownerType: 'TOWER',
      displayName: 'Казна Башни Огня',
      balances: { AP: 6100, GAP: 500 },
      available: true,
      updatedAt: '2026-12-13T10:05:00.000Z',
    });

    const dto = await promise;
    expect(dto?.balances['AP']).toBe(6100);
    expect(service.getTowerBalance('FIRE')?.balances['AP']).toBe(6100);
  });

  it('marks economy unavailable gracefully when HTTP request fails', async () => {
    const promise = service.loadTowerBalances();
    const req = httpMock.expectOne((r) => r.url.endsWith('/economy/towers'));
    req.flush('Bad Gateway', { status: 502, statusText: 'Bad Gateway' });

    const result = await promise;
    expect(result).toBeNull();
    expect(service.available()).toBeFalse();
    expect(service.loadingTowers()).toBeFalse();
  });
});
