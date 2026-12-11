import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CharacterDevelopmentVector,
  CharacterShowcaseAsset,
  CharacterViewNote,
  CreateCharacterViewRequest,
} from '../../../core/models/showcase.models';
import type { HeroMediaAttachmentDto } from '@lemon/heroes-sdk';
import { isAudioMedia, isVideoMedia } from '../../../core/utils/hero-ui.utils';

@Component({
  selector: 'app-character-views-stream',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-views-stream.component.html',
})
export class CharacterViewsStreamComponent {
  protected readonly isAudioMedia = isAudioMedia;
  protected readonly isVideoMedia = isVideoMedia;
  readonly actorName = input.required<string>();
  readonly seasonsFeedSlug = input.required<string>();
  readonly seasonsConnected = input<boolean>(false);
  readonly vectors = input.required<CharacterDevelopmentVector[]>();
  readonly views = input.required<CharacterViewNote[]>();
  readonly assets = input.required<CharacterShowcaseAsset[]>();
  readonly selectedVector = input<string | null>(null);
  readonly submitting = input<boolean>(false);

  readonly selectVector = output<string | null>();
  readonly publishView = output<CreateCharacterViewRequest>();
  readonly previewMedia = output<{ note: CharacterViewNote; media: HeroMediaAttachmentDto }>();

  readonly composerOpen = signal<boolean>(false);
  readonly viewMode = signal<'all' | 'views' | 'activity'>('all');
  draftTitle = '';
  draftText = '';
  draftType: 'thought' | 'proposal' | 'action' = 'thought';
  draftMood = '✨';
  draftVectorTag = '';
  draftSelectedAssetId = '';
  draftTodoText = '';

  readonly modeTabs: Array<{ id: 'all' | 'views' | 'activity'; label: string }> = [
    { id: 'all', label: 'Всё' },
    { id: 'views', label: 'Взгляды' },
    { id: 'activity', label: 'События' },
  ];

  readonly filteredViews = computed(() => {
    const vec = this.selectedVector();
    const mode = this.viewMode();
    return this.views().filter((v) => {
      if (mode !== 'all') {
        const isManual =
          v.eventKind === 'manual' ||
          (!v.eventKind && !v.tags.some((t) => t.startsWith('event:') && t !== 'event:manual'));
        if (mode === 'views' && !isManual) return false;
        if (mode === 'activity' && isManual) return false;
      }
      if (!vec) return true;
      return (
        v.tags.includes(`vector:${vec}`) ||
        v.tags.includes(vec) ||
        v.text.toLowerCase().includes(vec.toLowerCase())
      );
    });
  });

  toggleVector(tag: string): void {
    this.selectVector.emit(this.selectedVector() === tag ? null : tag);
  }

  getVectorChipClasses(tag: string): string {
    const base =
      'px-2.5 py-1 min-h-[26px] box-border rounded-full border font-label-code-sm text-[11px] font-semibold leading-none transition-colors duration-150 inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40';
    return this.selectedVector() === tag
      ? `${base} bg-primary text-on-primary border-primary shadow-xs`
      : `${base} bg-surface-container-low text-on-surface hover:bg-surface-container-high border-outline-variant/30`;
  }

  submitDraft(): void {
    const text = this.draftText.trim();
    if (!text || this.submitting()) return;

    const todoList = this.draftTodoText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title) => ({ title, completed: false, priority: 'MEDIUM' as const }));

    const assetKey = this.draftSelectedAssetId.trim();
    this.publishView.emit({
      title: this.draftTitle.trim() || undefined,
      text,
      type: this.draftType,
      moodEmoji: this.draftMood.trim() || '✨',
      vectorTag: this.draftVectorTag.trim() || this.selectedVector() || undefined,
      mediaAssetIds: assetKey ? [assetKey] : undefined,
      todoList: todoList.length > 0 ? todoList : undefined,
      pinToHero: true,
    });

    this.draftTitle = '';
    this.draftText = '';
    this.draftVectorTag = '';
    this.draftSelectedAssetId = '';
    this.draftTodoText = '';
    this.composerOpen.set(false);
  }
}

