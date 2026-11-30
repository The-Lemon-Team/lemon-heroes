import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UserProfile {
  id: string;
  handle: string;
  displayName: string;
  avatarIcon?: string;
  playerType: 'HUMAN' | 'AGENT' | 'GM';
  isAdmin?: boolean;
  defaultFeedSlug?: string;
}

const DEFAULT_PROFILE: UserProfile = {
  id: '1f3e6a64-721c-4d1d-8d52-6c3f4e30d30b',
  handle: 'alexey_lead',
  displayName: 'Алексей (Guild Lead)',
  avatarIcon: 'person',
  playerType: 'HUMAN',
  isAdmin: true,
};

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  readonly profiles = signal<UserProfile[]>([DEFAULT_PROFILE]);
  readonly activeProfileId = signal<string>(DEFAULT_PROFILE.id);
  readonly activeHeroId = signal<string>('actor-alisa');

  constructor() {
    void this.loadProfiles();
  }

  get currentProfileId(): string {
    return this.activeProfileId();
  }

  authHeaders(): HttpHeaders {
    const pid = this.activeProfileId();
    return pid ? new HttpHeaders({ 'x-profile-id': pid }) : new HttpHeaders();
  }

  async loadProfiles(): Promise<void> {
    try {
      const list = await firstValueFrom(this.http.get<UserProfile[]>(`${this.base}/profiles`));
      if (Array.isArray(list) && list.length > 0) {
        this.profiles.set(list);
        if (!list.some((p) => p.id === this.activeProfileId())) {
          this.activeProfileId.set(list[0].id);
        }
      }
    } catch {
      // Keep default profile offline
    }
  }

  setActiveHero(heroId: string): void {
    if (heroId) this.activeHeroId.set(heroId);
  }
}
