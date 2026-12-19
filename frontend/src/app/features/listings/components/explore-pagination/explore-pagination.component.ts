import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideChevronLeft, LucideChevronRight, LucideDynamicIcon } from '@lucide/angular';
import { LanguageService } from '../../../../core/services/language.service';

@Component({
  selector: 'app-explore-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LucideDynamicIcon],
  template: `
    @if (totalPages() > 1) {
      <nav
        class="pager"
        [attr.aria-label]="'EXPLORE.PAGINATION_ARIA' | transloco"
        data-testid="explore-pagination"
      >
        <button
          type="button"
          class="flip"
          [disabled]="currentPage() <= 0"
          [attr.aria-label]="'EXPLORE.PREV_PAGE' | transloco"
          data-testid="pager-prev"
          (click)="goTo(currentPage() - 1)"
        >
          <svg [lucideIcon]="ChevronLeftIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
        </button>

        @for (p of pages(); track p) {
          <button
            type="button"
            [attr.aria-current]="p === currentPage() ? 'page' : null"
            [attr.data-testid]="'pager-page-' + (p + 1)"
            (click)="goTo(p)"
          >
            {{ formatNumber(p + 1) }}
          </button>
        }

        <button
          type="button"
          class="flip"
          [disabled]="currentPage() >= totalPages() - 1"
          [attr.aria-label]="'EXPLORE.NEXT_PAGE' | transloco"
          data-testid="pager-next"
          (click)="goTo(currentPage() + 1)"
        >
          <svg [lucideIcon]="ChevronRightIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
        </button>
      </nav>
    }
  `,
  styles: `
    .pager {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin-top: 48px;
    }
    .pager button {
      min-width: 44px;
      height: 44px;
      padding: 0 16px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: transparent;
      font-weight: 600;
      font-size: 14px;
      color: var(--muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      transition: color 0.2s, border-color 0.2s, background 0.2s;
    }
    .pager button[aria-current='page'] {
      background: var(--text);
      color: var(--bg);
      border-color: var(--text);
    }
    .pager button:hover:not([aria-current]):not(:disabled) {
      color: var(--text);
      border-color: var(--line-strong);
    }
    .pager button:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  `,
})
export class ExplorePaginationComponent {
  private readonly language = inject(LanguageService);

  readonly currentPage = input<number>(0);
  readonly totalPages = input<number>(1);
  readonly pageChange = output<number>();

  protected readonly ChevronLeftIcon = LucideChevronLeft;
  protected readonly ChevronRightIcon = LucideChevronRight;

  protected readonly pages = computed(() => {
    const total = Math.max(0, this.totalPages());
    return Array.from({ length: total }, (_, i) => i);
  });

  protected formatNumber(value: number): string {
    const locale = this.language.currentLang() === 'ar' ? 'ar-EG' : 'en-US';
    return new Intl.NumberFormat(locale).format(value);
  }

  protected goTo(page: number): void {
    if (page >= 0 && page < this.totalPages() && page !== this.currentPage()) {
      this.pageChange.emit(page);
    }
  }
}
