import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export type SampleVoiceKey = 'support' | 'counter' | 'paradox';

@Component({
  selector: 'app-character-profile-insights',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-profile-insights.component.html',
})
export class CharacterProfileInsightsComponent {
  readonly actorName = input.required<string>();
  readonly paradoxPhilosophy = input<string>('');
  readonly favoriteDesire = input<string>('');
  readonly affinities = input<string[]>([]);
  readonly workConditions = input<string[]>([]);
  readonly sampleVoices = input<{ support: string; counter: string; paradox: string } | null>(null);

  readonly activeVoiceTab = signal<SampleVoiceKey>('paradox');

  readonly voiceTabs: Array<{ id: SampleVoiceKey; label: string }> = [
    { id: 'support', label: 'Поддержка' },
    { id: 'counter', label: 'Возражение' },
    { id: 'paradox', label: 'Парадокс' },
  ];

  readonly activeVoiceText = computed(() => {
    const voices = this.sampleVoices();
    if (!voices) return '';
    return voices[this.activeVoiceTab()] || voices.paradox || voices.support || voices.counter || '';
  });

  readonly hasVoiceSamples = computed(() => {
    const voices = this.sampleVoices();
    return Boolean(voices && (voices.support || voices.counter || voices.paradox));
  });
}
