import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SampleVoiceKey = 'support' | 'counter' | 'paradox';

export interface VoiceReactionCardVm {
  key: SampleVoiceKey;
  label: string;
  subtitle: string;
  badge: string;
  icon: string;
  cardClass: string;
  iconBoxClass: string;
  badgeClass: string;
  quoteClass: string;
  text: string;
}

const VOICE_CARD_PRESETS: Array<Omit<VoiceReactionCardVm, 'text'>> = [
  {
    key: 'support',
    label: 'Поддержка',
    subtitle: 'Когда разделяет и усиливает идею',
    badge: 'Support',
    icon: 'handshake',
    cardClass:
      'bg-gradient-to-br from-emerald-500/10 via-surface-container-lowest to-surface-container-lowest border-emerald-500/30',
    iconBoxClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30',
    quoteClass: 'border-emerald-500/60 bg-emerald-500/[0.06]',
  },
  {
    key: 'counter',
    label: 'Возражение',
    subtitle: 'Когда спорит и проверяет аргументы',
    badge: 'Counter',
    icon: 'bolt',
    cardClass:
      'bg-gradient-to-br from-rose-500/10 via-surface-container-lowest to-surface-container-lowest border-rose-500/30',
    iconBoxClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30',
    quoteClass: 'border-rose-500/60 bg-rose-500/[0.06]',
  },
  {
    key: 'paradox',
    label: 'Парадокс',
    subtitle: 'Когда соединяет противоположности',
    badge: 'Paradox',
    icon: 'all_inclusive',
    cardClass:
      'bg-gradient-to-br from-violet-500/12 via-surface-container-lowest to-amber-500/10 border-violet-500/35',
    iconBoxClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/30',
    quoteClass: 'border-violet-500/60 bg-violet-500/[0.07]',
  },
];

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

  readonly voiceCards = computed<VoiceReactionCardVm[]>(() => {
    const voices = this.sampleVoices();
    if (!voices) return [];
    return VOICE_CARD_PRESETS.map((preset) => ({
      ...preset,
      text: (voices[preset.key] ?? '').trim(),
    })).filter((card) => card.text.length > 0);
  });
}
