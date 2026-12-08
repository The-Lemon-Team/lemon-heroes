import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { getAccentPillClasses } from '../../core/utils/hero-ui.utils';

@Component({
  selector: 'app-tower-directory-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tower-directory-page.component.html',
})
export class TowerDirectoryPageComponent implements OnInit {
  protected readonly api = inject(HeroesApiService);
  protected readonly accentPill = getAccentPillClasses;

  ngOnInit(): void {
    void this.api.loadTowers();
  }
}
