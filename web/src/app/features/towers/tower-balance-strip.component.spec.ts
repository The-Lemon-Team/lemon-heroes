import { TestBed } from '@angular/core/testing';
import { TowerBalanceStripComponent } from './tower-balance-strip.component';

describe('TowerBalanceStripComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TowerBalanceStripComponent],
    }).compileComponents();
  });

  it('renders formatted currency badges sorted by AP, GAP, FP order', () => {
    const fixture = TestBed.createComponent(TowerBalanceStripComponent);
    fixture.componentRef.setInput('balance', {
      towerElement: 'GENESIS',
      accountId: 'acc:emitter',
      ownerType: 'EMITTER',
      displayName: 'Казна Главного Эмитента',
      balances: { FP: 1000, GAP: 1250, AP: 100 },
      available: true,
      updatedAt: '2026-12-13T10:00:00.000Z',
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Казна Эмитента');
    const chips = Array.from(el.querySelectorAll('span[title]'));
    expect(chips.length).toBe(3);
    expect(chips[0].textContent).toContain('AP');
    expect(chips[1].textContent).toContain('GAP');
    expect(chips[2].textContent).toContain('FP');
  });

  it('renders empty state when tower treasury has no balances', () => {
    const fixture = TestBed.createComponent(TowerBalanceStripComponent);
    fixture.componentRef.setInput('balance', {
      towerElement: 'WATER',
      accountId: 'acc:tower:WATER',
      ownerType: 'TOWER',
      displayName: 'Казна Башни Воды',
      balances: {},
      available: true,
      updatedAt: '2026-12-13T10:00:00.000Z',
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Казна башни');
    expect(el.textContent).toContain('Казна пуста');
  });

  it('renders unavailable state when economy service is offline', () => {
    const fixture = TestBed.createComponent(TowerBalanceStripComponent);
    fixture.componentRef.setInput('available', false);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Экономика недоступна');
  });

  it('emits refreshRequested without bubbling click when refresh button is clicked', () => {
    const fixture = TestBed.createComponent(TowerBalanceStripComponent);
    fixture.componentRef.setInput('showRefresh', true);
    fixture.detectChanges();

    const spy = jasmine.createSpy('refresh');
    fixture.componentInstance.refreshRequested.subscribe(spy);

    const button = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    expect(button).toBeTruthy();
    button.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
