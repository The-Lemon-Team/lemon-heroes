import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

export type PaginationToken = number | 'ellipsis-left' | 'ellipsis-right';

/**
 * Reusable accessible pagination bar with page window ellipsis and page-size selector.
 */
@Component({
  selector: 'app-pagination-controls',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagination-controls.component.html',
})
export class PaginationControlsComponent {
  readonly currentPage = input.required<number>();
  readonly totalItems = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly pageSizeOptions = input<number[]>([12, 24, 48]);
  readonly loading = input<boolean>(false);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(Math.max(0, this.totalItems()) / Math.max(1, this.pageSize()))),
  );

  readonly rangeStart = computed(() => {
    if (this.totalItems() <= 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  readonly rangeEnd = computed(() => {
    if (this.totalItems() <= 0) return 0;
    return Math.min(this.totalItems(), this.currentPage() * this.pageSize());
  });

  readonly pageTokens = computed<PaginationToken[]>(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    if (total <= 7) {
      return Array.from({ length: total }, (_, idx) => idx + 1);
    }

    const tokens: PaginationToken[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    if (start > 2) tokens.push('ellipsis-left');
    for (let page = start; page <= end; page++) {
      tokens.push(page);
    }
    if (end < total - 1) tokens.push('ellipsis-right');
    tokens.push(total);
    return tokens;
  });

  selectPage(page: number): void {
    const target = Math.min(this.totalPages(), Math.max(1, page));
    if (this.loading() || target === this.currentPage()) return;
    this.pageChange.emit(target);
  }

  onPageSizeSelect(nextSize: number | string): void {
    const parsed = Number(nextSize);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed === this.pageSize()) return;
    this.pageSizeChange.emit(parsed);
  }
}
