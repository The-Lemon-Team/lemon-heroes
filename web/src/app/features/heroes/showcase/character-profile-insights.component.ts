import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { HeroPhraseItemDto, HeroPhraseKind, HeroSampleVoicesDto } from '@lemon/heroes-sdk';
import { HERO_PHRASE_KIND_META } from '../../../core/utils/hero-ui.utils';

export interface HeroPhraseCardVm {
  id: string;
  kind: HeroPhraseKind;
  label: string;
  icon: string;
  cardClass: string;
  badgeClass: string;
  quoteClass: string;
  text: string;
}

@Component({
  selector: 'app-character-profile-insights',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-profile-insights.component.html',
})
export class CharacterProfileInsightsComponent {
  readonly actorName = input.required<string>();
  readonly paradoxPhilosophy = input<string>('');
  readonly favoriteDesire = input<string>('');
  readonly affinities = input<string[]>([]);
  readonly workConditions = input<string[]>([]);
  readonly sampleVoices = input<HeroSampleVoicesDto | null>(null);

  /** Unified human-readable description merging philosophy, driver/desire, and work context. */
  readonly unifiedDescriptionParagraphs = computed<string[]>(() => {
    const parts: string[] = [];
    const main = this.paradoxPhilosophy().trim();
    const desire = this.favoriteDesire().trim();
    const conds = this.workConditions()
      .map((c) => c.trim())
      .filter(Boolean);

    if (main) parts.push(main);
    if (desire && !main.toLowerCase().includes(desire.toLowerCase())) {
      parts.push(`Драйвер: ${desire}`);
    }
    if (conds.length > 0) {
      parts.push(`Включается в дело, когда: ${conds.join('; ')}.`);
    }
    return parts;
  });

  readonly normalizedTags = computed<string[]>(() =>
    this.affinities()
      .map((t) => String(t).trim().replace(/^#/, ''))
      .filter(Boolean),
  );

  readonly phraseCards = computed<HeroPhraseCardVm[]>(() => {
    const voices = this.sampleVoices();
    if (!voices) return [];

    const sourceItems: HeroPhraseItemDto[] =
      Array.isArray(voices.phrases) && voices.phrases.length > 0
        ? voices.phrases
        : ([
            voices.paradox?.trim()
              ? { id: 'legacy-paradox', kind: 'paradox' as const, text: voices.paradox.trim() }
              : null,
            voices.support?.trim()
              ? { id: 'legacy-support', kind: 'support' as const, text: voices.support.trim() }
              : null,
            voices.counter?.trim()
              ? { id: 'legacy-counter', kind: 'counter' as const, text: voices.counter.trim() }
              : null,
          ].filter(Boolean) as HeroPhraseItemDto[]);

    return sourceItems
      .filter((item) => item.text.trim().length > 0)
      .map((item, idx) => {
        const meta = HERO_PHRASE_KIND_META[item.kind] ?? HERO_PHRASE_KIND_META.paradox;
        return {
          id: item.id || `phrase-${idx}`,
          kind: item.kind,
          label: item.label?.trim() || meta.label,
          icon: meta.icon,
          cardClass: meta.cardClass,
          badgeClass: meta.badgeClass,
          quoteClass: meta.quoteClass,
          text: item.text.trim(),
        };
      });
  });
}
