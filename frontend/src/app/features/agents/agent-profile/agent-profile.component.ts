import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AgentProfile } from '../models/agent.model';
import { AgentDirectoryService } from '../services/agent-directory.service';

@Component({
  selector: 'app-agent-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, TranslocoPipe],
  template: `
    <div class="mx-auto max-w-4xl ps-4 pe-4 py-8 sm:ps-6 sm:pe-6 lg:ps-8 lg:pe-8">
      <div class="mb-6">
        <a
          routerLink="/agents"
          data-testid="agent-back-link"
          class="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
        >
          {{ 'AGENTS.PROFILE.BACK_TO_DIRECTORY' | transloco }}
        </a>
      </div>

      @if (loading()) {
        <div
          data-testid="agent-profile-loading"
          class="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          {{ 'AGENTS.PROFILE.LOADING' | transloco }}
        </div>
      } @else if (notFound()) {
        <div
          data-testid="agent-profile-not-found"
          class="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"
        >
          <h1 class="text-lg font-bold text-slate-900 dark:text-slate-100">
            {{ 'AGENTS.PROFILE.NOT_FOUND_TITLE' | transloco }}
          </h1>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {{ 'AGENTS.PROFILE.NOT_FOUND_SUBTITLE' | transloco }}
          </p>
          <a
            routerLink="/agents"
            class="mt-5 inline-flex items-center rounded-xl bg-emerald-600 ps-4 pe-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            {{ 'AGENTS.PROFILE.BACK_TO_DIRECTORY' | transloco }}
          </a>
        </div>
      } @else if (error()) {
        <div
          role="alert"
          data-testid="agent-profile-error"
          class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {{ 'AGENTS.PROFILE.LOAD_ERROR' | transloco }}
        </div>
      } @else if (profile(); as agent) {
        <section
          data-testid="agent-profile-header"
          class="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-center gap-4">
              <div
                aria-hidden="true"
                class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-2xl font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              >
                {{ initialOf(agent.username) }}
              </div>
              <div>
                <h1
                  data-testid="agent-profile-username"
                  class="text-2xl font-extrabold text-slate-900 dark:text-slate-100"
                >
                  {{ agent.username }}
                </h1>
                @if (agent.phone) {
                  <p
                    data-testid="agent-profile-phone"
                    dir="ltr"
                    class="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300"
                  >
                    {{ agent.phone }}
                  </p>
                }
              </div>
            </div>

            <div
              class="flex flex-col items-start rounded-2xl border border-amber-200 bg-amber-50/70 ps-5 pe-5 py-3 dark:border-amber-900/60 dark:bg-amber-950/40 sm:items-end"
            >
              <div class="flex items-center gap-1.5 text-2xl font-extrabold text-amber-800 dark:text-amber-300">
                <span aria-hidden="true">★</span>
                <span data-testid="agent-profile-rating">{{ formatRating(agent.averageRating) }}</span>
              </div>
              <p
                data-testid="agent-profile-review-count"
                class="mt-0.5 text-xs font-semibold text-amber-900/80 dark:text-amber-200/80"
              >
                {{ 'AGENTS.REVIEW_COUNT' | transloco: { count: agent.reviewCount } }}
              </p>
            </div>
          </div>
        </section>

        <section class="mt-8">
          <h2 class="text-lg font-bold text-slate-900 dark:text-slate-100">
            {{ 'AGENTS.PROFILE.REVIEWS_HEADING' | transloco }}
          </h2>

          @if (agent.reviews.content.length === 0) {
            <div
              data-testid="agent-reviews-empty"
              class="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900"
            >
              <p class="text-sm font-bold text-slate-900 dark:text-slate-100">
                {{ 'AGENTS.PROFILE.NO_REVIEWS_TITLE' | transloco }}
              </p>
              <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {{ 'AGENTS.PROFILE.NO_REVIEWS_SUBTITLE' | transloco }}
              </p>
            </div>
          } @else {
            <div data-testid="agent-reviews-list" class="mt-4 space-y-4">
              @for (review of agent.reviews.content; track review.id) {
                <article
                  data-testid="agent-review-card"
                  class="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {{ review.reviewerName }}
                    </span>
                    <div class="flex items-center gap-3 text-xs">
                      <span
                        class="inline-flex items-center gap-1 rounded-full bg-amber-50 ps-2.5 pe-2.5 py-0.5 font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                      >
                        ★ {{ review.rating }} / 5
                      </span>
                      <time class="text-slate-500 dark:text-slate-400">
                        {{ review.createdAt | date: 'mediumDate' }}
                      </time>
                    </div>
                  </div>
                  @if (review.comment) {
                    <p class="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {{ review.comment }}
                    </p>
                  }
                </article>
              }
            </div>

            @if (agent.reviews.totalPages > 1) {
              <div
                data-testid="agent-reviews-pagination"
                class="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800"
              >
                <p class="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {{
                    'AGENTS.PAGINATION.SUMMARY'
                      | transloco
                        : {
                            page: agent.reviews.page + 1,
                            totalPages: agent.reviews.totalPages,
                            total: agent.reviews.totalElements
                          }
                  }}
                </p>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="agent-reviews-prev-btn"
                    [disabled]="loading() || agent.reviews.page === 0"
                    (click)="goToPage(agent.reviews.page - 1)"
                    class="cursor-pointer rounded-xl border border-slate-300 bg-white ps-3.5 pe-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {{ 'AGENTS.PAGINATION.PREVIOUS' | transloco }}
                  </button>
                  <button
                    type="button"
                    data-testid="agent-reviews-next-btn"
                    [disabled]="loading() || agent.reviews.page + 1 >= agent.reviews.totalPages"
                    (click)="goToPage(agent.reviews.page + 1)"
                    class="cursor-pointer rounded-xl border border-slate-300 bg-white ps-3.5 pe-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {{ 'AGENTS.PAGINATION.NEXT' | transloco }}
                  </button>
                </div>
              </div>
            }
          }
        </section>
      }
    </div>
  `,
})
export class AgentProfileComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly agentService = inject(AgentDirectoryService);

  readonly profile = signal<AgentProfile | null>(null);
  readonly loading = signal(false);
  readonly notFound = signal(false);
  readonly error = signal(false);
  readonly page = signal(0);
  readonly size = signal(10);

  private agentId: number | null = null;

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const rawId = params.get('id');
      if (!rawId || !/^\d+$/.test(rawId)) {
        this.agentId = null;
        this.profile.set(null);
        this.loading.set(false);
        this.error.set(false);
        this.notFound.set(true);
        return;
      }
      const parsed = Number(rawId);
      if (!Number.isSafeInteger(parsed) || parsed <= 0) {
        this.agentId = null;
        this.profile.set(null);
        this.notFound.set(true);
        return;
      }
      this.agentId = parsed;
      this.page.set(0);
      this.loadProfile();
    });
  }

  goToPage(targetPage: number): void {
    const current = this.profile();
    if (!current || targetPage < 0 || targetPage >= current.reviews.totalPages) {
      return;
    }
    this.page.set(targetPage);
    this.loadProfile();
  }

  formatRating(value: number): string {
    return Number(value ?? 0).toFixed(2);
  }

  initialOf(username: string): string {
    const trimmed = (username ?? '').trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : 'A';
  }

  private loadProfile(): void {
    if (this.agentId == null) {
      return;
    }
    this.loading.set(true);
    this.notFound.set(false);
    this.error.set(false);

    this.agentService.getAgentProfile(this.agentId, this.page(), this.size()).subscribe({
      next: (response) => {
        this.profile.set(response);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.profile.set(null);
        this.loading.set(false);
        if (err.status === 404) {
          this.notFound.set(true);
        } else {
          this.error.set(true);
        }
      },
    });
  }
}
