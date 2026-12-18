import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AgentDirectoryItem, AgentDirectorySort } from '../models/agent.model';
import { AgentDirectoryService } from '../services/agent-directory.service';

@Component({
  selector: 'app-agents-directory',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <div class="mx-auto max-w-6xl ps-4 pe-4 py-8 sm:ps-6 sm:pe-6 lg:ps-8 lg:pe-8">
      <div class="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            {{ 'AGENTS.DIRECTORY.TITLE' | transloco }}
          </h1>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {{ 'AGENTS.DIRECTORY.SUBTITLE' | transloco }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <label class="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>{{ 'AGENTS.DIRECTORY.MIN_RATING_LABEL' | transloco }}</span>
            <select
              data-testid="agents-min-rating-select"
              [value]="minRatingValue()"
              (change)="onMinRatingChange($event)"
              class="rounded-xl border border-slate-300 bg-white ps-3 pe-8 py-2 text-sm font-medium text-slate-800 shadow-2xs focus:border-emerald-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">{{ 'AGENTS.DIRECTORY.MIN_RATING_ALL' | transloco }}</option>
              <option value="4">{{ 'AGENTS.DIRECTORY.MIN_RATING_4' | transloco }}</option>
              <option value="3">{{ 'AGENTS.DIRECTORY.MIN_RATING_3' | transloco }}</option>
              <option value="2">{{ 'AGENTS.DIRECTORY.MIN_RATING_2' | transloco }}</option>
              <option value="1">{{ 'AGENTS.DIRECTORY.MIN_RATING_1' | transloco }}</option>
            </select>
          </label>

          <label class="flex flex-col gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>{{ 'AGENTS.DIRECTORY.SORT_LABEL' | transloco }}</span>
            <select
              data-testid="agents-sort-select"
              [value]="sort()"
              (change)="onSortChange($event)"
              class="rounded-xl border border-slate-300 bg-white ps-3 pe-8 py-2 text-sm font-medium text-slate-800 shadow-2xs focus:border-emerald-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="rating,desc">{{ 'AGENTS.DIRECTORY.SORT_RATING_DESC' | transloco }}</option>
              <option value="rating,asc">{{ 'AGENTS.DIRECTORY.SORT_RATING_ASC' | transloco }}</option>
              <option value="reviews,desc">{{ 'AGENTS.DIRECTORY.SORT_REVIEWS_DESC' | transloco }}</option>
            </select>
          </label>
        </div>
      </div>

      @if (error()) {
        <div
          role="alert"
          data-testid="agents-error"
          class="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {{ 'AGENTS.DIRECTORY.LOAD_ERROR' | transloco }}
        </div>
      }

      @if (loading()) {
        <div
          data-testid="agents-loading"
          class="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          {{ 'AGENTS.DIRECTORY.LOADING' | transloco }}
        </div>
      } @else if (agents().length === 0 && !error()) {
        <div
          data-testid="agents-empty"
          class="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"
        >
          @if (minRating() !== null) {
            <p class="text-base font-bold text-slate-900 dark:text-slate-100">
              {{ 'AGENTS.EMPTY.FILTERED_TITLE' | transloco }}
            </p>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {{ 'AGENTS.EMPTY.FILTERED_SUBTITLE' | transloco }}
            </p>
            <button
              type="button"
              data-testid="agents-clear-filters-btn"
              (click)="clearFilters()"
              class="mt-4 cursor-pointer rounded-xl bg-emerald-600 ps-4 pe-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              {{ 'AGENTS.EMPTY.CLEAR_FILTERS' | transloco }}
            </button>
          } @else {
            <p class="text-base font-bold text-slate-900 dark:text-slate-100">
              {{ 'AGENTS.EMPTY.TITLE' | transloco }}
            </p>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {{ 'AGENTS.EMPTY.SUBTITLE' | transloco }}
            </p>
          }
        </div>
      } @else if (agents().length > 0) {
        <div
          data-testid="agents-grid"
          class="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          @for (agent of agents(); track agent.id) {
            <article
              data-testid="agent-card"
              class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-emerald-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
            >
              <div class="flex items-start gap-3.5">
                <div
                  aria-hidden="true"
                  class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-lg font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  {{ initialOf(agent.username) }}
                </div>
                <div class="min-w-0 flex-1">
                  <h2 class="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                    {{ agent.username }}
                  </h2>
                  <div class="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    <span
                      data-testid="agent-card-rating"
                      class="inline-flex items-center gap-1 rounded-full bg-amber-50 ps-2.5 pe-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    >
                      <span aria-hidden="true">★</span>
                      <span>{{ formatRating(agent.averageRating) }}</span>
                    </span>
                    <span class="text-xs text-slate-500 dark:text-slate-400">
                      {{ 'AGENTS.REVIEW_COUNT' | transloco: { count: agent.reviewCount } }}
                    </span>
                  </div>
                  @if (agent.phone) {
                    <p
                      dir="ltr"
                      class="mt-2 truncate text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      {{ agent.phone }}
                    </p>
                  }
                </div>
              </div>

              <div class="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <a
                  [routerLink]="['/agents', agent.id]"
                  data-testid="agent-card-link"
                  class="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 ps-4 pe-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
                >
                  {{ 'AGENTS.VIEW_PROFILE' | transloco }}
                </a>
              </div>
            </article>
          }
        </div>

        @if (totalPages() > 0) {
          <div
            data-testid="agents-pagination"
            class="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 dark:border-slate-800"
          >
            <p class="text-xs font-medium text-slate-600 dark:text-slate-300">
              {{
                'AGENTS.PAGINATION.SUMMARY'
                  | transloco: { page: page() + 1, totalPages: totalPages(), total: totalElements() }
              }}
            </p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                data-testid="agents-prev-btn"
                [disabled]="loading() || page() === 0"
                (click)="goToPage(page() - 1)"
                class="cursor-pointer rounded-xl border border-slate-300 bg-white ps-3.5 pe-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {{ 'AGENTS.PAGINATION.PREVIOUS' | transloco }}
              </button>
              <button
                type="button"
                data-testid="agents-next-btn"
                [disabled]="loading() || page() + 1 >= totalPages()"
                (click)="goToPage(page() + 1)"
                class="cursor-pointer rounded-xl border border-slate-300 bg-white ps-3.5 pe-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {{ 'AGENTS.PAGINATION.NEXT' | transloco }}
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class AgentsDirectoryComponent implements OnInit {
  private readonly agentService = inject(AgentDirectoryService);

  readonly agents = signal<AgentDirectoryItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly page = signal(0);
  readonly size = signal(12);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly sort = signal<AgentDirectorySort>('rating,desc');
  readonly minRating = signal<number | null>(null);

  ngOnInit(): void {
    this.loadAgents();
  }

  onSortChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as AgentDirectorySort;
    this.sort.set(value);
    this.page.set(0);
    this.loadAgents();
  }

  minRatingValue(): string {
    const val = this.minRating();
    return val === null ? '' : String(val);
  }

  onMinRatingChange(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    this.minRating.set(raw === '' ? null : Number(raw));
    this.page.set(0);
    this.loadAgents();
  }

  clearFilters(): void {
    this.minRating.set(null);
    this.sort.set('rating,desc');
    this.page.set(0);
    this.loadAgents();
  }

  goToPage(targetPage: number): void {
    if (targetPage < 0 || (this.totalPages() > 0 && targetPage >= this.totalPages())) {
      return;
    }
    this.page.set(targetPage);
    this.loadAgents();
  }

  formatRating(value: number): string {
    return Number(value ?? 0).toFixed(2);
  }

  initialOf(username: string): string {
    const trimmed = (username ?? '').trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : 'A';
  }

  loadAgents(): void {
    this.loading.set(true);
    this.error.set(false);
    this.agentService
      .listAgents({
        minRating: this.minRating(),
        sort: this.sort(),
        page: this.page(),
        size: this.size(),
      })
      .subscribe({
        next: (response) => {
          this.agents.set(response.content);
          this.page.set(response.page);
          this.size.set(response.size);
          this.totalElements.set(response.totalElements);
          this.totalPages.set(response.totalPages);
          this.loading.set(false);
        },
        error: () => {
          this.agents.set([]);
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }
}
