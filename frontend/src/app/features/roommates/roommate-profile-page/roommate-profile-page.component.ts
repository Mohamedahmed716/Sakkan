import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subscription } from 'rxjs';
import { ProblemDetail } from '../../../core/api/models/problem-detail.model';
import { AppLang, LanguageService } from '../../../core/services/language.service';
import { UiButtonComponent } from '../../../shared/components/ui-button/ui-button.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { RoommateProfileResponse } from '../models/roommate.model';
import { RoommateProfileFormComponent } from '../roommate-profile-form/roommate-profile-form.component';
import { RoommateProfileService } from '../services/roommate-profile.service';

@Component({
  selector: 'app-roommate-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    TranslocoPipe,
    LocalizedCurrencyPipe,
    RoommateProfileFormComponent,
    UiButtonComponent,
  ],
  template: `
    <section class="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-8 text-start sm:ps-6 sm:pe-6">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {{ 'ROOMMATES.PAGE.TITLE' | transloco }}
            </h1>
            @if (!loading() && !loadError() && mode() === 'view' && profile(); as current) {
              <span
                data-testid="roommate-status-badge"
                [class]="
                  current.active
                    ? 'inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 ps-3 pe-3 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'inline-flex items-center rounded-full border border-slate-300 bg-slate-100 ps-3 pe-3 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                "
              >
                {{ (current.active ? 'ROOMMATES.STATUS.ACTIVE' : 'ROOMMATES.STATUS.PAUSED') | transloco }}
              </span>
            }
          </div>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {{ pageSubtitleKey() | transloco }}
          </p>
        </div>

        @if (!loading() && !loadError() && mode() === 'view' && profile()) {
          <app-ui-button
            variant="primary"
            type="button"
            data-testid="roommate-edit-btn"
            (clicked)="startEditing()"
          >
            {{ 'ROOMMATES.ACTIONS.EDIT_PROFILE' | transloco }}
          </app-ui-button>
        }
      </div>

      @if (successToastKey(); as toastKey) {
        <div
          role="status"
          data-testid="roommate-profile-toast"
          class="flex items-center justify-between gap-3 rounded-xl border-s-4 border-emerald-600 bg-emerald-50 ps-4 pe-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <span>{{ toastKey | transloco }}</span>
          <button
            type="button"
            (click)="dismissToast()"
            class="shrink-0 cursor-pointer rounded-md ps-2 pe-2 py-1 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
            [attr.aria-label]="'ROOMMATES.ACTIONS.CANCEL' | transloco"
          >
            ✕
          </button>
        </div>
      }

      @if (loading()) {
        <div
          data-testid="roommate-profile-loading"
          class="rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-12 text-center text-sm text-slate-500 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          {{ 'ROOMMATES.PAGE.LOADING' | transloco }}
        </div>
      } @else if (loadError(); as errorKey) {
        <div
          role="alert"
          data-testid="roommate-profile-load-error"
          class="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 ps-6 pe-6 py-6 text-sm text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div>
            <p class="font-semibold">{{ errorKey | transloco }}</p>
            @if (loadErrorDetail()) {
              <p class="mt-1 text-xs opacity-90">{{ loadErrorDetail() }}</p>
            }
          </div>
          <div>
            <app-ui-button
              variant="outline"
              type="button"
              data-testid="roommate-retry-btn"
              (clicked)="loadProfile()"
            >
              {{ 'ROOMMATES.ACTIONS.RETRY' | transloco }}
            </app-ui-button>
          </div>
        </div>
      } @else if (mode() === 'view' && profile(); as current) {
        <div
          data-testid="roommate-profile-view"
          class="space-y-6 rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-6 shadow-2xs transition-colors dark:border-slate-800 dark:bg-slate-900"
        >
          <dl class="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div class="rounded-xl border border-slate-100 bg-slate-50/70 ps-4 pe-4 py-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <dt class="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                {{ 'ROOMMATES.VIEW.CITY_LABEL' | transloco }}
              </dt>
              <dd
                data-testid="roommate-view-city"
                class="mt-1 text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {{ current.cityName }}
              </dd>
            </div>

            <div class="rounded-xl border border-slate-100 bg-slate-50/70 ps-4 pe-4 py-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <dt class="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                {{ 'ROOMMATES.VIEW.BUDGET_LABEL' | transloco }}
              </dt>
              <dd
                data-testid="roommate-view-budget"
                class="mt-1 text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {{ current.budgetMin | localizedCurrency: current.budgetCurrency }} –
                {{ current.budgetMax | localizedCurrency: current.budgetCurrency }}
              </dd>
            </div>

            <div class="rounded-xl border border-slate-100 bg-slate-50/70 ps-4 pe-4 py-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <dt class="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                {{ 'ROOMMATES.VIEW.MOVE_IN_LABEL' | transloco }}
              </dt>
              <dd
                data-testid="roommate-view-move-in"
                class="mt-1 text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {{ current.moveInDate | date: 'mediumDate' : undefined : dateLocale() }}
              </dd>
            </div>
          </dl>

          <div class="space-y-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h2 class="text-sm font-bold text-slate-900 dark:text-slate-100">
              {{ 'ROOMMATES.VIEW.LIFESTYLE_LABEL' | transloco }}
            </h2>
            <div data-testid="roommate-view-tags" class="flex flex-wrap gap-2">
              @if (current.lifestyleTags.length > 0) {
                @for (tag of current.lifestyleTags; track tag) {
                  <span
                    class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 ps-3 pe-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    {{ 'ROOMMATES.TAGS.' + tag | transloco }}
                  </span>
                }
              } @else {
                <p class="text-sm text-slate-500 dark:text-slate-400">
                  {{ 'ROOMMATES.VIEW.TAGS_EMPTY' | transloco }}
                </p>
              }
            </div>
          </div>

          <div class="space-y-2 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h2 class="text-sm font-bold text-slate-900 dark:text-slate-100">
              {{ 'ROOMMATES.VIEW.BIO_LABEL' | transloco }}
            </h2>
            <div data-testid="roommate-view-bio">
              @if (current.bio && current.bio.trim().length > 0) {
                <p class="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {{ current.bio }}
                </p>
              } @else {
                <p class="text-sm text-slate-500 dark:text-slate-400">
                  {{ 'ROOMMATES.VIEW.BIO_EMPTY' | transloco }}
                </p>
              }
            </div>
          </div>

          <div class="border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>{{ 'ROOMMATES.VIEW.LAST_UPDATED' | transloco }}: </span>
            <time [attr.datetime]="current.updatedAt">
              {{ current.updatedAt | date: 'medium' : undefined : dateLocale() }}
            </time>
          </div>
        </div>
      } @else {
        <app-roommate-profile-form
          [initialProfile]="mode() === 'edit' ? profile() : null"
          [showCancel]="mode() === 'edit'"
          (saved)="onProfileSaved($event)"
          (cancelled)="onEditCancelled()"
          (conflictDetected)="loadProfile()"
        />
      }
    </section>
  `,
})
export class RoommateProfilePageComponent implements OnInit {
  private readonly roommateProfileService = inject(RoommateProfileService);
  private readonly languageService = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal<boolean>(true);
  protected readonly profile = signal<RoommateProfileResponse | null>(null);
  protected readonly mode = signal<'create' | 'view' | 'edit'>('create');
  protected readonly loadError = signal<string | null>(null);
  protected readonly loadErrorDetail = signal<string | null>(null);
  protected readonly successToastKey = signal<string | null>(null);

  protected readonly dateLocale = computed(() =>
    this.languageService.currentLang() === 'ar' ? 'ar' : 'en-US',
  );

  protected readonly pageSubtitleKey = computed(() => {
    const currentMode = this.mode();
    if (currentMode === 'view') {
      return 'ROOMMATES.PAGE.SUBTITLE_VIEW';
    }
    if (currentMode === 'edit') {
      return 'ROOMMATES.PAGE.SUBTITLE_EDIT';
    }
    return 'ROOMMATES.PAGE.SUBTITLE_CREATE';
  });

  private activeLoadSub?: Subscription;
  private lastLang: AppLang | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.activeLoadSub?.unsubscribe();
    });

    effect(() => {
      const lang = this.languageService.currentLang();
      untracked(() => {
        if (this.lastLang === null) {
          this.lastLang = lang;
          return;
        }
        if (this.lastLang === lang) {
          return;
        }
        this.lastLang = lang;
        // Only reload GET /me while viewing; create/edit mode relies on Form 17 to refresh locations without wiping unsaved edits.
        if (this.mode() === 'view' && this.profile() !== null) {
          this.loadProfile();
        }
      });
    });
  }

  ngOnInit(): void {
    this.loadProfile();
  }

  protected loadProfile(): void {
    this.activeLoadSub?.unsubscribe();
    this.loading.set(true);
    this.loadError.set(null);
    this.loadErrorDetail.set(null);

    this.activeLoadSub = this.roommateProfileService.getMyProfile().subscribe({
      next: (res) => {
        this.profile.set(res);
        this.mode.set('view');
        this.loadError.set(null);
        this.loadErrorDetail.set(null);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.profile.set(null);
          this.mode.set('create');
          this.loadError.set(null);
          this.loadErrorDetail.set(null);
          this.loading.set(false);
          return;
        }

        const detail =
          err instanceof HttpErrorResponse && err.error && typeof err.error === 'object'
            ? ((err.error as Partial<ProblemDetail>).detail ?? null)
            : null;
        this.loadError.set('ROOMMATES.ERRORS.LOAD_ERROR');
        this.loadErrorDetail.set(detail);
        this.loading.set(false);
      },
    });
  }

  protected startEditing(): void {
    this.successToastKey.set(null);
    this.mode.set('edit');
  }

  protected onProfileSaved(savedProfile: RoommateProfileResponse): void {
    const wasCreate = this.mode() === 'create';
    this.profile.set(savedProfile);
    this.mode.set('view');
    this.successToastKey.set(
      wasCreate ? 'ROOMMATES.FEEDBACK.CREATED_SUCCESS' : 'ROOMMATES.FEEDBACK.UPDATED_SUCCESS',
    );
  }

  protected onEditCancelled(): void {
    this.mode.set('view');
  }

  protected dismissToast(): void {
    this.successToastKey.set(null);
  }
}
