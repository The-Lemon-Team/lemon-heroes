import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EconomyService } from '../../core/services/economy.service';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { getAccentPillClasses } from '../../core/utils/hero-ui.utils';
import { TowerBalanceStripComponent } from './tower-balance-strip.component';

@Component({
  selector: 'app-tower-directory-page',
  standalone: true,
  imports: [RouterLink, TowerBalanceStripComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tower-directory-page.component.html',
})
export class TowerDirectoryPageComponent implements OnInit {
  protected readonly api = inject(HeroesApiService);
  protected readonly economy = inject(EconomyService);
  protected readonly accentPill = getAccentPillClasses;

  ngOnInit(): void {
    void this.api.loadTowers();
    void this.economy.loadTowerBalances();
  }
}
