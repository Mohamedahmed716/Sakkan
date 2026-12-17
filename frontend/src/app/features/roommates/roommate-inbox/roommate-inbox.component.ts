import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subscription } from 'rxjs';
import { ProblemDetail } from '../../../core/api/models/problem-detail.model';
import { LanguageService } from '../../../core/services/language.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import { UiButtonComponent } from '../../../shared/components/ui-button/ui-button.component';
import { RoommateConversationResponse } from '../models/roommate-messaging.model';
import { RoommateMessagingService } from '../services/roommate-messaging.service';

@Component({
  selector: 'app-roommate-inbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, RouterLinkActive, TranslocoPipe, UiButtonComponent],
  template: `
    <section class="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-8 text-start sm:ps-6 sm:pe-6">
      <nav
        class="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800"
        [attr.aria-label]="'ROOMMATES.INBOX.TITLE' | transloco"
      >
        <a
          routerLink="/roommates/profile"
          routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
          data-testid="roommate-subnav-profile"
          class="rounded-lg ps-3 pe-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {{ 'ROOMMATES.SUGGESTIONS.SUBNAV_PROFILE' | transloco }}
        </a>
        <a
          routerLink="/roommates/suggestions"
          routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
          data-testid="roommate-subnav-suggestions"
          class="rounded-lg ps-3 pe-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {{ 'ROOMMATES.SUGGESTIONS.SUBNAV_SUGGESTIONS' | transloco }}
        </a>
        <a
          routerLink="/roommates/inbox"
          routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
          data-testid="roommate-subnav-inbox"
          class="inline-flex items-center gap-2 rounded-lg ps-3 pe-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span>{{ 'ROOMMATES.SUGGESTIONS.SUBNAV_INBOX' | transloco }}</span>
          @if (totalUnreadCount() > 0) {
            <span
              data-testid="subnav-inbox-unread-badge"
              class="inline-flex min-w-5 items-center justify-center rounded-full bg-emerald-600 ps-1.5 pe-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
            >
              {{ totalUnreadCount() > 99 ? '99+' : totalUnreadCount() }}
            </span>
          }
        </a>
      </nav>

      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {{ 'ROOMMATES.INBOX.TITLE' | transloco }}
            </h1>
            @if (totalUnreadCount() > 0) {
              <span
                data-testid="inbox-total-unread"
                class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 ps-3 pe-3 py-0.5 text-xs font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                {{ 'ROOMMATES.INBOX.TOTAL_UNREAD' | transloco: { count: totalUnreadCount() } }}
              </span>
            }
          </div>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {{ 'ROOMMATES.INBOX.SUBTITLE' | transloco }}
          </p>
        </div>

        <a
          routerLink="/roommates/suggestions"
          class="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white ps-4 pe-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {{ 'ROOMMATES.INBOX.BROWSE_MATCHES' | transloco }}
        </a>
      </div>

      @if (loading()) {
        <div
          role="status"
          aria-busy="true"
          data-testid="inbox-loading"
          class="rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-12 text-center text-sm text-slate-500 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          {{ 'ROOMMATES.INBOX.LOADING' | transloco }}
        </div>
      } @else if (loadError()) {
        <div
          role="alert"
          data-testid="inbox-load-error"
          class="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 ps-6 pe-6 py-6 text-sm text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div>
            <p class="font-semibold">{{ 'ROOMMATES.INBOX.LOAD_ERROR' | transloco }}</p>
            @if (loadErrorDetail(); as detail) {
              <p class="mt-1 text-xs opacity-90">{{ detail }}</p>
            }
          </div>
          <app-ui-button
            variant="outline"
            type="button"
            data-testid="inbox-retry-btn"
            (clicked)="loadPage(page())"
          >
            {{ 'ROOMMATES.ACTIONS.RETRY' | transloco }}
          </app-ui-button>
        </div>
      } @else if (conversations().length === 0) {
        <div
          data-testid="inbox-empty"
          class="space-y-4 rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-12 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
            {{ 'ROOMMATES.INBOX.EMPTY_TITLE' | transloco }}
          </h2>
          <p class="text-sm text-slate-600 dark:text-slate-400">
            {{ 'ROOMMATES.INBOX.EMPTY_DESCRIPTION' | transloco }}
          </p>
          <div>
            <a
              routerLink="/roommates/suggestions"
              data-testid="inbox-find-matches-link"
              class="inline-flex items-center justify-center rounded-xl bg-emerald-600 ps-5 pe-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {{ 'ROOMMATES.INBOX.EMPTY_CTA' | transloco }}
            </a>
          </div>
        </div>
      } @else {
        <ul data-testid="inbox-list" class="space-y-3">
          @for (conv of conversations(); track conv.id) {
            <li>
              <a
                [routerLink]="['/roommates/conversations', conv.id]"
                [state]="{ otherParticipantId: conv.otherParticipantId, unreadCount: conv.unreadCount }"
                data-testid="inbox-conversation-item"
                [class]="
                  conv.unreadCount > 0
                    ? 'flex items-center justify-between gap-4 rounded-2xl border border-emerald-300 bg-emerald-50/40 ps-5 pe-5 py-4 shadow-2xs transition hover:border-emerald-400 hover:bg-emerald-50/70 dark:border-emerald-800/80 dark:bg-emerald-950/20 dark:hover:border-emerald-700'
                    : 'flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white ps-5 pe-5 py-4 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
                "
              >
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {{
                        'ROOMMATES.INBOX.PARTICIPANT_LABEL'
                          | transloco: { id: conv.otherParticipantId }
                      }}
                    </span>
                    @if (conv.unreadCount > 0) {
                      <span
                        data-testid="inbox-unread-badge"
                        [attr.aria-label]="
                          'ROOMMATES.INBOX.UNREAD_BADGE_ARIA'
                            | transloco: { count: conv.unreadCount }
                        "
                        class="inline-flex min-w-5 items-center justify-center rounded-full bg-emerald-600 ps-2 pe-2 py-0.5 text-xs font-bold text-white"
                      >
                        {{ conv.unreadCount }}
                      </span>
                    }
                  </div>

                  <p
                    data-testid="inbox-last-message"
                    [class]="
                      conv.unreadCount > 0
                        ? 'truncate text-sm font-semibold text-slate-900 dark:text-slate-100'
                        : 'truncate text-sm text-slate-600 dark:text-slate-400'
                    "
                  >
                    @if (isSentByCurrentUser(conv)) {
                      <span class="font-semibold text-emerald-700 dark:text-emerald-400">
                        {{ 'ROOMMATES.INBOX.YOU_PREFIX' | transloco }}
                      </span>
                    }
                    <span>{{ conv.lastMessage.body }}</span>
                  </p>
                </div>

                <div class="shrink-0 text-end">
                  <time
                    [attr.datetime]="conv.lastMessageAt || conv.lastMessage.sentAt"
                    class="block text-xs font-medium text-slate-500 dark:text-slate-400"
                  >
                    {{
                      (conv.lastMessageAt || conv.lastMessage.sentAt)
                        | date: 'short' : undefined : dateLocale()
                    }}
                  </time>
                  <span class="mt-1 inline-block text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {{ 'ROOMMATES.INBOX.OPEN_THREAD' | transloco }}
                  </span>
                </div>
              </a>
            </li>
          }
        </ul>

        @if (totalPages() > 1) {
          <nav
            data-testid="inbox-pagination"
            class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white ps-4 pe-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <p class="text-xs font-medium text-slate-600 dark:text-slate-400">
              {{
                'ROOMMATES.SUGGESTIONS.PAGINATION.SUMMARY'
                  | transloco
                    : {
                        page: page() + 1,
                        totalPages: totalPages(),
                        total: totalElements(),
                      }
              }}
            </p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                data-testid="inbox-prev-page"
                [disabled]="page() <= 0 || loading()"
                (click)="loadPage(page() - 1)"
                class="cursor-pointer rounded-lg border border-slate-300 bg-white ps-3 pe-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {{ 'ROOMMATES.SUGGESTIONS.PAGINATION.PREVIOUS' | transloco }}
              </button>
              <button
                type="button"
                data-testid="inbox-next-page"
                [disabled]="page() >= totalPages() - 1 || loading()"
                (click)="loadPage(page() + 1)"
                class="cursor-pointer rounded-lg border border-slate-300 bg-white ps-3 pe-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {{ 'ROOMMATES.SUGGESTIONS.PAGINATION.NEXT' | transloco }}
              </button>
            </div>
          </nav>
        }
      }
    </section>
  `,
})
export class RoommateInboxComponent implements OnInit {
  private readonly messagingService = inject(RoommateMessagingService);
  private readonly language = inject(LanguageService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSize = 20;
  readonly dateLocale = computed(() => (this.language.currentLang() === 'ar' ? 'ar' : 'en-US'));
  readonly totalUnreadCount = this.messagingService.unreadCount;

  readonly loading = signal<boolean>(true);
  readonly loadError = signal<boolean>(false);
  readonly loadErrorDetail = signal<string | null>(null);
  readonly conversations = signal<RoommateConversationResponse[]>([]);
  readonly page = signal<number>(0);
  readonly totalPages = signal<number>(0);
  readonly totalElements = signal<number>(0);

  private loadSub: Subscription | null = null;

  ngOnInit(): void {
    this.loadPage(0);
    this.destroyRef.onDestroy(() => this.loadSub?.unsubscribe());
  }

  loadPage(page: number): void {
    const safePage = Math.max(0, page);
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.loadError.set(false);
    this.loadErrorDetail.set(null);

    this.loadSub = this.messagingService
      .listConversations(safePage, this.pageSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.conversations.set(res.content);
          this.page.set(res.page);
          this.totalPages.set(res.totalPages);
          this.totalElements.set(res.totalElements);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.loadError.set(true);
          const detail =
            err instanceof HttpErrorResponse
              ? ((err.error as ProblemDetail | undefined)?.detail ?? null)
              : null;
          this.loadErrorDetail.set(detail);
        },
      });
  }

  isSentByCurrentUser(conv: RoommateConversationResponse): boolean {
    const myId = this.tokenStorage.currentUserId();
    return myId !== null && conv.lastMessage.senderId === myId;
  }
}
