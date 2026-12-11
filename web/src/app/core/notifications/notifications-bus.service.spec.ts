import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HeroNotificationsBannerComponent } from '../../shared/components/hero-notifications-banner.component';
import { provideRouter } from '@angular/router';
import { NotificationsBusService } from './notifications-bus.service';

describe('NotificationsBusService & HeroNotificationsBannerComponent', () => {
  let service: NotificationsBusService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem('lemon_heroes_dismissed_notifications_v1');
    TestBed.configureTestingModule({
      imports: [HeroNotificationsBannerComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(NotificationsBusService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.removeItem('lemon_heroes_dismissed_notifications_v1');
  });

  it('orders primary NATIVE notifications before BOARD items and supports custom bus providers', async () => {
    service.registerProvider({
      id: 'local-ext',
      source: 'LOCAL',
      priority: 3,
      fetchNotifications: async () => [
        {
          id: 'local-1',
          source: 'LOCAL',
          priority: 3,
          title: 'Локальная подсказка',
          message: 'Из расширения шины',
          createdAt: '2026-12-11T10:00:00.000Z',
        },
      ],
    });

    const loadPromise = service.loadNotifications();
    const req = httpMock.expectOne((r) => r.url.endsWith('/notifications'));
    req.flush({
      primaryCount: 1,
      boardCount: 1,
      boardSlug: 'lemon-heroes-notifications',
      boardUrl: 'http://192.168.1.100:4260/boards/lemon-heroes-notifications',
      items: [
        {
          id: 'board:note-1',
          source: 'BOARD',
          priority: 2,
          title: 'Board хронология',
          message: 'Сообщение из Board',
          dateKey: '2026-12-11',
          time: '11:58',
          createdAt: '2026-12-11T08:58:00.000Z',
        },
        {
          id: 'notif-cyberpunk-avatars-2026-12',
          source: 'NATIVE',
          priority: 1,
          title: 'Визуальная вселенная CyberPunk',
          message: 'Совместная работа с Анси и Окацией',
          actorId: 'actor-ansy',
          coActorId: 'actor-okatsiya',
          isPinned: true,
          createdAt: '2026-12-11T08:58:00.000Z',
        },
      ],
    });

    await loadPromise;

    expect(service.items().map((i) => i.id)).toEqual([
      'notif-cyberpunk-avatars-2026-12',
      'board:note-1',
      'local-1',
    ]);
    expect(service.primaryNotifications().length).toBe(2);
    expect(service.boardNotifications().length).toBe(1);

    service.dismiss('notif-cyberpunk-avatars-2026-12');
    expect(service.primaryNotifications().some((n) => n.id === 'notif-cyberpunk-avatars-2026-12')).toBeFalse();
    expect(service.hasDismissed()).toBeTrue();

    service.restoreAll();
    expect(service.primaryNotifications().some((n) => n.id === 'notif-cyberpunk-avatars-2026-12')).toBeTrue();
  });

  it('renders compact island banner and opens segmented Board chronology drawer on demand', () => {
    const fixture = TestBed.createComponent(HeroNotificationsBannerComponent);
    const primaryItem = {
      id: 'notif-cyberpunk-avatars-2026-12',
      source: 'NATIVE' as const,
      priority: 1,
      title: 'Визуальная вселенная CyberPunk: получите свой аватар',
      message: 'Совместная работа с Анси и Окацией',
      badge: 'CyberPunk · Аватары',
      actorId: 'actor-ansy',
      coActorId: 'actor-okatsiya',
      ctaLabel: 'К героям и аватарам',
      ctaUrl: '/heroes',
      createdAt: '2026-12-11T08:58:00.000Z',
    };
    const boardItem = {
      id: 'board:note-1',
      source: 'BOARD' as const,
      priority: 2,
      title: 'Хронология CyberPunk',
      message: 'Запись из Board',
      dateKey: '2026-12-11',
      time: '11:58',
      createdAt: '2026-12-11T08:58:00.000Z',
    };

    fixture.componentRef.setInput('allNotifications', [primaryItem, boardItem]);
    fixture.componentRef.setInput('primaryNotifications', [primaryItem]);
    fixture.componentRef.setInput('boardNotifications', [boardItem]);
    fixture.componentRef.setInput('drawerOpen', false);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Визуальная вселенная CyberPunk');
    expect(el.querySelector('[data-testid="board-notifications-chronology"]')).toBeNull();

    const toggleSpy = jasmine.createSpy('toggleDrawer');
    fixture.componentInstance.toggleDrawer.subscribe(toggleSpy);
    const toggleBtn = el.querySelector('[data-testid="toggle-board-notifications-btn"]') as HTMLButtonElement;
    toggleBtn.click();
    expect(toggleSpy).toHaveBeenCalledWith('BOARD');

    fixture.componentRef.setInput('drawerOpen', true);
    fixture.componentRef.setInput('drawerTab', 'BOARD');
    fixture.detectChanges();

    const drawer = el.querySelector('[data-testid="board-notifications-chronology"]');
    expect(drawer?.textContent).toContain('Board · 2026-12-11 11:58');
    expect(drawer?.textContent).toContain('Хронология CyberPunk');
  });
});
