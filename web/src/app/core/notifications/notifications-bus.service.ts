import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { HeroNotificationDto, NotificationsFeedResponseDto } from '@lemon/heroes-sdk';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { NotificationBusProvider } from './notifications.models';

const DISMISSED_STORAGE_KEY = 'lemon_heroes_dismissed_notifications_v1';

function readDismissedIds(): Set<string> {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeDismissedIds(ids: ReadonlySet<string>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage restrictions
  }
}

function resolveBrowserBoardUrl(rawUrl: string | null | undefined, boardSlug: string): string {
  const fallbackSlug = encodeURIComponent(boardSlug || 'lemon-heroes-notifications');
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    if (host === 'localhost' || host === '127.0.0.1') {
      return `http://192.168.1.100:4260/boards/${fallbackSlug}`;
    }
    return `${protocol}//${host}:4260/boards/${fallbackSlug}`;
  }
  return rawUrl || `http://192.168.1.100:4260/boards/${fallbackSlug}`;
}

@Injectable({ providedIn: 'root' })
export class NotificationsBusService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  private readonly customProviders: NotificationBusProvider[] = [];
  private loadInFlight: Promise<void> | null = null;

  readonly items = signal<HeroNotificationDto[]>([]);
  readonly boardSlug = signal<string>('lemon-heroes-notifications');
  readonly boardUrl = signal<string>(
    resolveBrowserBoardUrl(null, 'lemon-heroes-notifications'),
  );
  readonly loading = signal<boolean>(false);
  readonly dismissedIds = signal<Set<string>>(readDismissedIds());
  readonly drawerOpen = signal<boolean>(false);
  readonly drawerTab = signal<'ALL' | 'BOARD'>('ALL');

  readonly primaryNotifications = computed(() => {
    const dismissed = this.dismissedIds();
    return this.items().filter((n) => n.source !== 'BOARD' && !dismissed.has(n.id));
  });

  readonly boardNotifications = computed(() => {
    const dismissed = this.dismissedIds();
    return this.items().filter((n) => n.source === 'BOARD' && !dismissed.has(n.id));
  });

  readonly totalActiveCount = computed(
    () => this.primaryNotifications().length + this.boardNotifications().length,
  );

  readonly hasDismissed = computed(() => this.dismissedIds().size > 0);

  toggleDrawer(preferredTab?: 'ALL' | 'BOARD'): void {
    if (preferredTab && (!this.drawerOpen() || this.drawerTab() !== preferredTab)) {
      this.drawerTab.set(preferredTab);
      this.drawerOpen.set(true);
      return;
    }
    this.drawerOpen.update((open) => !open);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  registerProvider(provider: NotificationBusProvider): void {
    if (this.customProviders.some((p) => p.id === provider.id)) return;
    this.customProviders.push(provider);
  }

  async loadNotifications(): Promise<void> {
    if (this.loadInFlight) return this.loadInFlight;

    this.loadInFlight = (async () => {
      this.loading.set(true);
      try {
        const apiFeedPromise = firstValueFrom(
          this.http.get<NotificationsFeedResponseDto>(`${this.base}/notifications`),
        ).catch(() => null);

        const customPromises = this.customProviders.map((provider) =>
          provider.fetchNotifications().catch(() => [] as HeroNotificationDto[]),
        );

        const [apiFeed, ...customBatches] = await Promise.all([apiFeedPromise, ...customPromises]);

        if (apiFeed?.boardSlug) {
          this.boardSlug.set(apiFeed.boardSlug);
          this.boardUrl.set(resolveBrowserBoardUrl(apiFeed.boardUrl, apiFeed.boardSlug));
        }

        const merged = [
          ...(apiFeed?.items ?? []),
          ...customBatches.flat(),
        ].sort((a, b) => {
          if (a.priority !== b.priority) return a.priority - b.priority;
          if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        });

        this.items.set(merged);
      } finally {
        this.loading.set(false);
        this.loadInFlight = null;
      }
    })();

    return this.loadInFlight;
  }

  dismiss(id: string): void {
    const next = new Set(this.dismissedIds());
    next.add(id);
    this.dismissedIds.set(next);
    writeDismissedIds(next);
  }

  restoreAll(): void {
    const empty = new Set<string>();
    this.dismissedIds.set(empty);
    writeDismissedIds(empty);
  }
}
