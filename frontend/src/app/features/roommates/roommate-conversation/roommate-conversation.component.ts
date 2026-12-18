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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, Subscription, catchError, combineLatest } from 'rxjs';
import { ProblemDetail } from '../../../core/api/models/problem-detail.model';
import { LanguageService } from '../../../core/services/language.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import { UiButtonComponent } from '../../../shared/components/ui-button/ui-button.component';
import { RoommateMessageResponse } from '../models/roommate-messaging.model';
import { RoommateMessagingService } from '../services/roommate-messaging.service';

const MAX_BODY_LENGTH = 2000;

interface ConversationNavState {
  otherParticipantId?: number;
  displayName?: string;
}

@Component({
  selector: 'app-roommate-conversation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, TranslocoPipe, UiButtonComponent],
  template: `
    <section class="mx-auto max-w-4xl space-y-5 ps-4 pe-4 py-8 text-start sm:ps-6 sm:pe-6">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div class="flex items-center gap-3">
          <a
            routerLink="/roommates/inbox"
            data-testid="conversation-back-btn"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white ps-3 pe-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {{ 'ROOMMATES.CONVERSATION.BACK_TO_INBOX' | transloco }}
          </a>
          <div>
            <h1
              data-testid="conversation-title"
              class="text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100"
            >
              @if (recipientDisplayName(); as name) {
                {{ name }}
              } @else if (otherParticipantId(); as otherId) {
                {{ 'ROOMMATES.INBOX.PARTICIPANT_LABEL' | transloco: { id: otherId } }}
              } @else {
                {{ 'ROOMMATES.CONVERSATION.TITLE_FALLBACK' | transloco }}
              }
            </h1>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ 'ROOMMATES.CONVERSATION.SUBTITLE' | transloco }}
            </p>
          </div>
        </div>
      </div>

      @if (loading()) {
        <div
          role="status"
          aria-busy="true"
          data-testid="conversation-loading"
          class="rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-12 text-center text-sm text-slate-500 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          {{ 'ROOMMATES.CONVERSATION.LOADING' | transloco }}
        </div>
      } @else if (loadErrorKey(); as errorKey) {
        <div
          role="alert"
          data-testid="conversation-load-error"
          class="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 ps-6 pe-6 py-6 text-sm text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div>
            <p class="font-semibold">{{ errorKey | transloco }}</p>
            @if (loadErrorDetail(); as detail) {
              <p class="mt-1 text-xs opacity-90">{{ detail }}</p>
            }
          </div>
          @if (conversationId() !== null) {
            <app-ui-button
              variant="outline"
              type="button"
              data-testid="conversation-retry-btn"
              (clicked)="reloadCurrent()"
            >
              {{ 'ROOMMATES.ACTIONS.RETRY' | transloco }}
            </app-ui-button>
          }
        </div>
      } @else {
        <div
          class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white ps-4 pe-4 py-5 shadow-2xs sm:ps-6 sm:pe-6 dark:border-slate-800 dark:bg-slate-900"
        >
          @if (hasMoreMessages()) {
            <div class="flex justify-center">
              <button
                type="button"
                data-testid="conversation-load-older"
                [disabled]="loadingOlder()"
                (click)="loadOlder()"
                class="cursor-pointer rounded-lg border border-slate-300 bg-white ps-3 pe-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {{
                  (loadingOlder()
                    ? 'ROOMMATES.CONVERSATION.LOADING_OLDER'
                    : 'ROOMMATES.CONVERSATION.LOAD_OLDER') | transloco
                }}
              </button>
            </div>
          }

          @if (messages().length === 0) {
            <p
              data-testid="conversation-empty"
              class="py-8 text-center text-sm text-slate-500 dark:text-slate-400"
            >
              {{ 'ROOMMATES.CONVERSATION.EMPTY' | transloco }}
            </p>
          } @else {
            <div data-testid="conversation-messages" class="flex flex-col gap-3">
              @for (msg of messages(); track msg.id) {
                <article
                  data-testid="conversation-message-item"
                  [attr.data-sender]="isMine(msg) ? 'me' : 'other'"
                  [class]="
                    isMine(msg)
                      ? 'max-w-[82%] self-end rounded-2xl rounded-ee-xs bg-emerald-600 ps-4 pe-4 py-2.5 text-sm text-white shadow-2xs'
                      : 'max-w-[82%] self-start rounded-2xl rounded-es-xs border border-slate-200 bg-slate-50 ps-4 pe-4 py-2.5 text-sm text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                  "
                >
                  <p class="whitespace-pre-wrap break-words">{{ msg.body }}</p>
                  <time
                    [attr.datetime]="msg.sentAt"
                    [class]="
                      isMine(msg)
                        ? 'mt-1 block text-end text-[11px] text-emerald-100'
                        : 'mt-1 block text-end text-[11px] text-slate-500 dark:text-slate-400'
                    "
                  >
                    {{ msg.sentAt | date: 'short' : undefined : dateLocale() }}
                  </time>
                </article>
              }
            </div>
          }

          @if (sendErrorKey(); as errKey) {
            <div
              role="alert"
              data-testid="conversation-send-error"
              class="rounded-xl border-s-4 border-rose-600 bg-rose-50 ps-4 pe-4 py-3 text-xs text-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <p class="font-semibold">{{ errKey | transloco }}</p>
              @if (sendErrorDetail(); as detail) {
                <p class="mt-0.5 opacity-90">{{ detail }}</p>
              }
            </div>
          }

          <form
            data-testid="conversation-send-form"
            (submit)="onSubmit($event)"
            class="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <label for="conversation-message-input" class="sr-only">
              {{ 'ROOMMATES.CONVERSATION.INPUT_LABEL' | transloco }}
            </label>
            <textarea
              id="conversation-message-input"
              data-testid="conversation-message-input"
              rows="3"
              [attr.maxlength]="maxBodyLength"
              [value]="draftBody()"
              [placeholder]="'ROOMMATES.CONVERSATION.INPUT_PLACEHOLDER' | transloco"
              [disabled]="sending()"
              (input)="onBodyInput($event)"
              (keydown.enter)="onEnterKey($event)"
              class="w-full rounded-xl border border-slate-300 bg-white ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            ></textarea>

            @if (validationErrorKey(); as vKey) {
              <p
                role="alert"
                data-testid="conversation-validation-error"
                class="text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {{ vKey | transloco }}
              </p>
            }

            <div class="flex flex-wrap items-center justify-between gap-3">
              <span class="text-xs text-slate-500 dark:text-slate-400">
                {{
                  'ROOMMATES.CONVERSATION.CHAR_COUNTER'
                    | transloco: { count: draftBody().length, max: maxBodyLength }
                }}
              </span>

              <app-ui-button
                variant="primary"
                type="submit"
                data-testid="conversation-send-btn"
                [disabled]="sending() || otherParticipantId() === null"
              >
                {{
                  (sending()
                    ? 'ROOMMATES.CONVERSATION.SENDING'
                    : 'ROOMMATES.CONVERSATION.SEND_BUTTON') | transloco
                }}
              </app-ui-button>
            </div>
          </form>
        </div>
      }
    </section>
  `,
})
export class RoommateConversationComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messagingService = inject(RoommateMessagingService);
  private readonly language = inject(LanguageService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly maxBodyLength = MAX_BODY_LENGTH;
  readonly pageSize = 50;
  readonly dateLocale = computed(() => (this.language.currentLang() === 'ar' ? 'ar' : 'en-US'));

  readonly conversationId = signal<number | null>(null);
  readonly otherParticipantId = signal<number | null>(null);
  readonly recipientDisplayName = signal<string | null>(null);

  readonly loading = signal<boolean>(true);
  readonly loadingOlder = signal<boolean>(false);
  readonly sending = signal<boolean>(false);
  readonly loadErrorKey = signal<string | null>(null);
  readonly loadErrorDetail = signal<string | null>(null);
  readonly sendErrorKey = signal<string | null>(null);
  readonly sendErrorDetail = signal<string | null>(null);
  readonly validationErrorKey = signal<string | null>(null);

  readonly messages = signal<RoommateMessageResponse[]>([]);
  readonly currentPage = signal<number>(0);
  readonly totalPages = signal<number>(0);
  readonly draftBody = signal<string>('');

  readonly hasMoreMessages = computed(() => this.currentPage() + 1 < this.totalPages());

  private activeSub: Subscription | null = null;
  private olderSub: Subscription | null = null;
  private sendSub: Subscription | null = null;

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params, query]) => {
        const rawId = params.get('conversationId');
        const navState = this.readNavState();
        const queryName = query.get('name');
        this.recipientDisplayName.set(navState?.displayName ?? (queryName?.trim() || null));

        if (rawId !== null) {
          const parsedId = Number(rawId);
          if (!Number.isInteger(parsedId) || parsedId <= 0) {
            this.conversationId.set(null);
            this.loading.set(false);
            this.loadErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.NOT_FOUND');
            return;
          }
          this.conversationId.set(parsedId);
          this.otherParticipantId.set(navState?.otherParticipantId ?? null);
          this.loadConversation(parsedId);
        } else {
          this.conversationId.set(null);
          const recipientRaw = query.get('recipientId');
          const recipientId = recipientRaw ? Number(recipientRaw) : NaN;
          if (!Number.isInteger(recipientId) || recipientId <= 0) {
            this.otherParticipantId.set(null);
            this.loading.set(false);
            this.loadErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.RECIPIENT_MISSING');
            return;
          }
          this.otherParticipantId.set(recipientId);
          this.initializeNewConversation(recipientId, this.recipientDisplayName());
        }
      });

    this.destroyRef.onDestroy(() => {
      this.activeSub?.unsubscribe();
      this.olderSub?.unsubscribe();
      this.sendSub?.unsubscribe();
    });
  }

  reloadCurrent(): void {
    const id = this.conversationId();
    if (id !== null) {
      this.loadConversation(id);
    }
  }

  loadOlder(): void {
    const id = this.conversationId();
    if (id === null || !this.hasMoreMessages() || this.loadingOlder()) {
      return;
    }
    const nextPage = this.currentPage() + 1;
    this.olderSub?.unsubscribe();
    this.loadingOlder.set(true);

    this.olderSub = this.messagingService
      .listMessages(id, nextPage, this.pageSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const existingIds = new Set(this.messages().map((m) => m.id));
          const olderChronological = [...res.content]
            .reverse()
            .filter((m) => !existingIds.has(m.id));
          this.messages.update((current) => [...olderChronological, ...current]);
          this.currentPage.set(res.page);
          this.totalPages.set(res.totalPages);
          this.loadingOlder.set(false);
        },
        error: () => {
          this.loadingOlder.set(false);
        },
      });
  }

  onBodyInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.draftBody.set(value);
    if (this.validationErrorKey() && value.trim().length > 0 && value.trim().length <= MAX_BODY_LENGTH) {
      this.validationErrorKey.set(null);
    }
  }

  onEnterKey(event: Event): void {
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.shiftKey) {
      return;
    }
    keyEvent.preventDefault();
    this.submitMessage();
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.submitMessage();
  }

  submitMessage(): void {
    if (this.sending()) {
      return;
    }
    const recipientId = this.otherParticipantId();
    if (recipientId === null) {
      return;
    }

    const trimmed = this.draftBody().trim();
    if (trimmed.length === 0) {
      this.validationErrorKey.set('ROOMMATES.CONVERSATION.VALIDATION.BODY_REQUIRED');
      return;
    }
    if (trimmed.length > MAX_BODY_LENGTH) {
      this.validationErrorKey.set('ROOMMATES.CONVERSATION.VALIDATION.BODY_MAX_LENGTH');
      return;
    }

    this.validationErrorKey.set(null);
    this.sendErrorKey.set(null);
    this.sendErrorDetail.set(null);
    this.sending.set(true);
    this.sendSub?.unsubscribe();

    this.sendSub = this.messagingService
      .sendMessage({ recipientId, body: trimmed })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (sent) => {
          this.sending.set(false);
          this.draftBody.set('');
          this.messages.update((existing) =>
            existing.some((m) => m.id === sent.id) ? existing : [...existing, sent],
          );
          if (this.conversationId() === null) {
            this.conversationId.set(sent.conversationId);
            void this.router.navigate(['/roommates/conversations', sent.conversationId], {
              replaceUrl: true,
              state: {
                otherParticipantId: recipientId,
                displayName: this.recipientDisplayName() ?? undefined,
              },
            });
          }
        },
        error: (err: unknown) => {
          this.sending.set(false);
          this.handleSendError(err);
        },
      });
  }

  isMine(message: RoommateMessageResponse): boolean {
    const myId = this.tokenStorage.currentUserId();
    return myId !== null && message.senderId === myId;
  }

  private loadConversation(id: number): void {
    this.activeSub?.unsubscribe();
    this.loading.set(true);
    this.loadErrorKey.set(null);
    this.loadErrorDetail.set(null);
    this.messages.set([]);

    this.activeSub = this.messagingService
      .listMessages(id, 0, this.pageSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const chronological = [...res.content].reverse();
          this.messages.set(chronological);
          this.currentPage.set(res.page);
          this.totalPages.set(res.totalPages);
          this.loading.set(false);

          this.resolveOtherParticipantIfMissing(id, chronological);
          this.messagingService
            .markRead(id)
            .pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef))
            .subscribe();
        },
        error: (err: unknown) => {
          this.loading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 404) {
            this.loadErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.NOT_FOUND');
          } else {
            this.loadErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.LOAD_ERROR');
          }
          const detail =
            err instanceof HttpErrorResponse
              ? ((err.error as ProblemDetail | undefined)?.detail ?? null)
              : null;
          this.loadErrorDetail.set(detail);
        },
      });
  }

  private initializeNewConversation(recipientId: number, displayName: string | null): void {
    this.activeSub?.unsubscribe();
    this.loading.set(true);
    this.loadErrorKey.set(null);
    this.messages.set([]);

    this.activeSub = this.messagingService
      .listConversations(0, 50)
      .pipe(
        catchError(() => EMPTY),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          const existing = res.content.find((c) => c.otherParticipantId === recipientId);
          if (existing) {
            void this.router.navigate(['/roommates/conversations', existing.id], {
              replaceUrl: true,
              state: {
                otherParticipantId: recipientId,
                displayName: displayName ?? undefined,
              },
            });
            return;
          }
          this.loading.set(false);
        },
        complete: () => {
          if (this.loading()) {
            this.loading.set(false);
          }
        },
      });
  }

  private resolveOtherParticipantIfMissing(
    conversationId: number,
    loadedMessages: RoommateMessageResponse[],
  ): void {
    if (this.otherParticipantId() !== null) {
      return;
    }
    const myId = this.tokenStorage.currentUserId();
    const otherMsg = loadedMessages.find((m) => myId === null || m.senderId !== myId);
    if (otherMsg) {
      this.otherParticipantId.set(otherMsg.senderId);
      return;
    }
    this.messagingService
      .listConversations(0, 50)
      .pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        const found = res.content.find((c) => c.id === conversationId);
        if (found) {
          this.otherParticipantId.set(found.otherParticipantId);
        }
      });
  }

  private handleSendError(err: unknown): void {
    if (err instanceof HttpErrorResponse) {
      const detail = (err.error as ProblemDetail | undefined)?.detail ?? null;
      if (err.status === 429) {
        this.sendErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.RATE_LIMITED');
        this.sendErrorDetail.set(detail);
        return;
      }
      if (err.status === 404) {
        this.sendErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.RECIPIENT_NOT_FOUND');
        this.sendErrorDetail.set(detail);
        return;
      }
      if (err.status === 400) {
        this.sendErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.INVALID_MESSAGE');
        this.sendErrorDetail.set(detail);
        return;
      }
      this.sendErrorDetail.set(detail);
    }
    this.sendErrorKey.set('ROOMMATES.CONVERSATION.ERRORS.SEND_FAILED');
  }

  private readNavState(): ConversationNavState | null {
    const routerState = this.router.lastSuccessfulNavigation()?.extras?.state as
      | ConversationNavState
      | undefined;
    if (routerState && (routerState.otherParticipantId || routerState.displayName)) {
      return routerState;
    }
    if (typeof window !== 'undefined' && window.history?.state) {
      return window.history.state as ConversationNavState;
    }
    return null;
  }
}
