import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { TowerEconomyBalanceDto } from '@lemon/heroes-sdk';
import { formatEconomyBalanceEntries } from '../../core/utils/economy.utils';

@Component({
  selector: 'app-tower-balance-strip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tower-balance-strip.component.html',
})
export class TowerBalanceStripComponent {
  readonly balance = input<TowerEconomyBalanceDto | null>(null);
  readonly loading = input<boolean>(false);
  readonly available = input<boolean>(true);
  readonly showRefresh = input<boolean>(false);
  readonly refreshRequested = output<void>();

  readonly entries = computed(() =>
    formatEconomyBalanceEntries(this.balance()?.balances),
  );

  readonly headingLabel = computed(() =>
    this.balance()?.ownerType === 'EMITTER' ? 'Казна Эмитента' : 'Казна башни',
  );

  readonly isUnavailable = computed(() => {
    const current = this.balance();
    if (current !== null) return !current.available;
    return !this.available();
  });

  onRefreshClick(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.refreshRequested.emit();
  }
}
