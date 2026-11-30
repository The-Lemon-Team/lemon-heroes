import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { ShowcaseAssetIntent, ShowcaseAssetSlot } from '@lemon/heroes-sdk';
import { CharacterShowcaseService } from '../../core/services/character-showcase.service';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';

@Component({
  selector: 'app-asset-studio-page',
  standalone: true,
  imports: [FormsModule, RouterLink, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './asset-studio-page.component.html',
})
export class AssetStudioPageComponent implements OnInit {
  protected readonly heroesApi = inject(HeroesApiService);
  private readonly showcaseService = inject(CharacterShowcaseService);

  readonly uploading = signal<boolean>(false);
  readonly statusMsg = signal<string | null>(null);

  selectedHeroId = 'actor-alisa';
  selectedSlot: ShowcaseAssetSlot = 'GALLERY';
  selectedIntent: ShowcaseAssetIntent = 'showcase';
  vectorTag = '';
  title = '';
  prompt = '';
  selectedFiles: File[] = [];

  readonly promptLibrary = [
    {
      hero: 'Алиса (actor-alisa)',
      file: 'prompts/image-generation/alisa-cartoon-nano-banana.md',
      style: 'Stylized Cartoon + Cyber Glasses',
      preview: '/avatars/alisa.png',
    },
    {
      hero: 'Алиса (actor-alisa)',
      file: 'prompts/image-generation/alisa-realistic-v3.md',
      style: 'Realistic Cinematic Portrait v3',
      preview: '/avatars/alisa-human.jpg',
    },
    {
      hero: 'Анси (actor-ansy)',
      file: 'prompts/image-generation/ansy-cartoon-nano-banana.md',
      style: 'Cyber City Cartoon (Light & Dark)',
      preview: null,
    },
  ];

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
  }

  onFilesPicked(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    this.selectedFiles = Array.from(inputEl.files ?? []);
    inputEl.value = '';
  }

  async uploadBatch(): Promise<void> {
    if (this.selectedFiles.length === 0) return;
    this.uploading.set(true);
    this.statusMsg.set(null);
    try {
      const payloads = this.selectedFiles.map((file) => ({
        file,
        filename: file.name,
        mimeType: file.type || 'image/png',
        slot: this.selectedSlot,
        intent: this.selectedIntent,
        vectorTag: this.vectorTag.trim() || undefined,
        title: this.title.trim() || file.name,
        prompt: this.prompt.trim() || undefined,
      }));
      const uploaded = await this.showcaseService.addAssetsBatch(this.selectedHeroId, payloads);
      this.statusMsg.set(`Загружено ассетов: ${uploaded.length} в витрину ${this.selectedHeroId}.`);
      this.selectedFiles = [];
      this.title = '';
      this.prompt = '';
    } finally {
      this.uploading.set(false);
    }
  }
}
