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
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subscription, catchError, combineLatest, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { ProblemDetail } from '../../../core/api/models/problem-detail.model';
import { AppLang, LanguageService } from '../../../core/services/language.service';
import { UiButtonComponent } from '../../../shared/components/ui-button/ui-button.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { RoommateProfileResponse } from '../models/roommate.model';
import {
  RoommateSuggestionPageResponse,
  RoommateSuggestionResponse,
  SuggestionScope,
} from '../models/roommate-suggestion.model';
import { RoommateProfileService } from '../services/roommate-profile.service';
import { RoommateSuggestionService } from '../services/roommate-suggestion.service';

const ALLOWED_MIN_SCORES = new Set([0, 40, 60, 80]);

type ScoreTier = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'LOW';

interface NormalizedQuery {
  scope: SuggestionScope;
  minScore: number;
  page: number;
  lang: AppLang;
}

@Component({
  selector: 'app-suggested-matches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    LocalizedCurrencyPipe,
    UiButtonComponent,
  ],
  template: `
    <section class="mx-auto max-w-5xl space-y-6 ps-4 pe-4 py-8 text-start sm:ps-6 sm:pe-6">
      <nav
        class="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800"
        [attr.aria-label]="'ROOMMATES.SUGGESTIONS.TITLE' | transloco"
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
          class="rounded-lg ps-3 pe-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {{ 'ROOMMATES.SUGGESTIONS.SUBNAV_INBOX' | transloco }}
        </a>
      </nav>

      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {{ 'ROOMMATES.SUGGESTIONS.TITLE' | transloco }}
            </h1>
            @if (!noProfile() && myProfile(); as current) {
              <span
                data-testid="suggestions-profile-status"
                [class]="
                  current.active
                    ? 'inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 ps-3 pe-3 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'inline-flex items-center rounded-full border border-amber-300 bg-amber-50 ps-3 pe-3 py-0.5 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                "
              >
                {{ (current.active ? 'ROOMMATES.STATUS.ACTIVE' : 'ROOMMATES.STATUS.PAUSED') | transloco }}
              </span>
            }
          </div>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {{ 'ROOMMATES.SUGGESTIONS.SUBTITLE' | transloco }}
          </p>
        </div>

        @if (!noProfile() && myProfile(); as current) {
          <button
            type="button"
            data-testid="suggestions-toggle-active"
            [disabled]="togglingActive()"
            (click)="toggleActive()"
            class="cursor-pointer rounded-xl border border-slate-300 bg-white ps-4 pe-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            @if (togglingActive()) {
              {{ 'ROOMMATES.SUGGESTIONS.UPDATING_STATUS' | transloco }}
            } @else if (current.active) {
              {{ 'ROOMMATES.SUGGESTIONS.PAUSE_PROFILE' | transloco }}
            } @else {
              {{ 'ROOMMATES.SUGGESTIONS.RESUME_PROFILE' | transloco }}
            }
          </button>
        }
      </div>

      @if (!noProfile() && myProfile()?.active === false) {
        <div
          role="status"
          data-testid="suggestions-paused-banner"
          class="rounded-xl border-s-4 border-amber-500 bg-amber-50 ps-4 pe-4 py-3 text-sm font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
        >
          {{ 'ROOMMATES.SUGGESTIONS.PAUSED_BANNER' | transloco }}
        </div>
      }

      @if (toggleError()) {
        <div
          role="alert"
          data-testid="suggestions-toggle-error"
          class="flex items-start justify-between gap-3 rounded-xl border-s-4 border-rose-600 bg-rose-50 ps-4 pe-4 py-3 text-sm text-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div>
            <p class="font-semibold">{{ 'ROOMMATES.SUGGESTIONS.TOGGLE_ERROR' | transloco }}</p>
            @if (toggleErrorDetail(); as detail) {
              <p class="mt-0.5 text-xs opacity-90">{{ detail }}</p>
            }
          </div>
          <button
            type="button"
            (click)="dismissToggleError()"
            class="shrink-0 cursor-pointer rounded-md ps-2 pe-2 py-1 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:text-rose-200 dark:hover:bg-rose-900/60"
            [attr.aria-label]="'ROOMMATES.SUGGESTIONS.DISMISS' | transloco"
          >
            ✕
          </button>
        </div>
      }

      @if (!noProfile()) {
        <div
          class="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white ps-4 pe-4 py-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex flex-wrap items-end gap-4">
            <div>
              <span class="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                {{ 'ROOMMATES.SUGGESTIONS.SCOPE_LABEL' | transloco }}
              </span>
              <div
                role="group"
                [attr.aria-label]="'ROOMMATES.SUGGESTIONS.SCOPE_LABEL' | transloco"
                class="mt-1.5 inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
              >
                <button
                  type="button"
                  data-testid="suggestions-scope-city"
                  [attr.aria-pressed]="scope() === 'city'"
                  (click)="setScope('city')"
                  [class]="
                    scope() === 'city'
                      ? 'cursor-pointer rounded-lg bg-emerald-600 ps-3 pe-3 py-1.5 text-xs font-semibold text-white shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500'
                      : 'cursor-pointer rounded-lg ps-3 pe-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-slate-200 dark:hover:bg-slate-700'
                  "
                >
                  {{ 'ROOMMATES.SUGGESTIONS.SCOPE_CITY' | transloco }}
                </button>
                <button
                  type="button"
                  data-testid="suggestions-scope-all"
                  [attr.aria-pressed]="scope() === 'all'"
                  (click)="setScope('all')"
                  [class]="
                    scope() === 'all'
                      ? 'cursor-pointer rounded-lg bg-emerald-600 ps-3 pe-3 py-1.5 text-xs font-semibold text-white shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500'
                      : 'cursor-pointer rounded-lg ps-3 pe-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-slate-200 dark:hover:bg-slate-700'
                  "
                >
                  {{ 'ROOMMATES.SUGGESTIONS.SCOPE_ALL' | transloco }}
                </button>
              </div>
            </div>

            <div>
              <label
                for="min-score-select"
                class="block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                {{ 'ROOMMATES.SUGGESTIONS.MIN_SCORE_LABEL' | transloco }}
              </label>
              <select
                id="min-score-select"
                data-testid="suggestions-min-score"
                [value]="minScore()"
                (change)="onMinScoreChange($event)"
                class="mt-1.5 rounded-xl border border-slate-300 bg-white ps-3 pe-8 py-2 text-xs font-semibold text-slate-800 shadow-2xs focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="0">{{ 'ROOMMATES.SUGGESTIONS.MIN_SCORE_ANY' | transloco }}</option>
                <option value="40">{{ 'ROOMMATES.SUGGESTIONS.MIN_SCORE_40' | transloco }}</option>
                <option value="60">{{ 'ROOMMATES.SUGGESTIONS.MIN_SCORE_60' | transloco }}</option>
                <option value="80">{{ 'ROOMMATES.SUGGESTIONS.MIN_SCORE_80' | transloco }}</option>
              </select>
            </div>
          </div>

          @if (!loading() && !loadError() && suggestions().length > 0) {
            <p
              aria-live="polite"
              data-testid="suggestions-count"
              class="text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              {{
                'ROOMMATES.SUGGESTIONS.COUNT_SUMMARY'
                  | transloco
                    : {
                        from: rangeStart(),
                        to: rangeEnd(),
                        total: totalElements(),
                      }
              }}
            </p>
          }
        </div>
      }

      @if (noProfile()) {
        <div
          data-testid="suggestions-no-profile"
          class="space-y-4 rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-12 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 class="text-lg font-bold text-slate-900 dark:text-slate-100">
            {{ 'ROOMMATES.SUGGESTIONS.NO_PROFILE_TITLE' | transloco }}
          </h2>
          <p class="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            {{ 'ROOMMATES.SUGGESTIONS.NO_PROFILE_DESCRIPTION' | transloco }}
          </p>
          <div>
            <a
              routerLink="/roommates/profile"
              class="inline-flex items-center justify-center rounded-xl bg-emerald-600 ps-5 pe-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {{ 'ROOMMATES.SUGGESTIONS.NO_PROFILE_CTA' | transloco }}
            </a>
          </div>
        </div>
      } @else if (loading()) {
        <div
          role="status"
          aria-busy="true"
          data-testid="suggestions-loading"
          class="rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-12 text-center text-sm text-slate-500 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          {{ 'ROOMMATES.SUGGESTIONS.LOADING' | transloco }}
        </div>
      } @else if (loadError()) {
        <div
          role="alert"
          data-testid="suggestions-load-error"
          class="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 ps-6 pe-6 py-6 text-sm text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div>
            <p class="font-semibold">{{ 'ROOMMATES.SUGGESTIONS.LOAD_ERROR' | transloco }}</p>
            @if (loadErrorDetail(); as detail) {
              <p class="mt-1 text-xs opacity-90">{{ detail }}</p>
            }
          </div>
          <app-ui-button
            variant="outline"
            type="button"
            data-testid="suggestions-retry-btn"
            (clicked)="retry()"
          >
            {{ 'ROOMMATES.SUGGESTIONS.RETRY' | transloco }}
          </app-ui-button>
        </div>
      } @else if (suggestions().length === 0 && totalElements() === 0) {
        <div
          data-testid="suggestions-empty"
          class="space-y-4 rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-12 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
            {{ 'ROOMMATES.SUGGESTIONS.EMPTY_TITLE' | transloco }}
          </h2>
          <p class="text-sm text-slate-600 dark:text-slate-400">
            {{ 'ROOMMATES.SUGGESTIONS.EMPTY_DESCRIPTION' | transloco }}
          </p>
          <div>
            @if (scope() === 'city' && minScore() === 0) {
              <button
                type="button"
                data-testid="suggestions-search-all-btn"
                (click)="switchToAllCities()"
                class="cursor-pointer rounded-xl bg-emerald-600 ps-4 pe-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {{ 'ROOMMATES.SUGGESTIONS.SEARCH_ALL_CITIES' | transloco }}
              </button>
            } @else {
              <button
                type="button"
                data-testid="suggestions-reset-filters-btn"
                (click)="resetFilters()"
                class="cursor-pointer rounded-xl border border-slate-300 bg-white ps-4 pe-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                {{ 'ROOMMATES.SUGGESTIONS.RESET_FILTERS' | transloco }}
              </button>
            }
          </div>
        </div>
      } @else if (suggestions().length > 0) {
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          @for (item of suggestions(); track item.profileId) {
            <article
              data-testid="suggestion-card"
              class="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white ps-5 pe-5 py-5 shadow-2xs transition-colors dark:border-slate-800 dark:bg-slate-900"
            >
              <div class="space-y-3">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <h2 class="truncate text-lg font-bold text-slate-900 dark:text-slate-100">
                      {{ item.displayName }}
                    </h2>
                    <p class="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {{
                        item.cityName ||
                          ('ROOMMATES.SUGGESTIONS.CITY_FALLBACK' | transloco: { id: item.cityId })
                      }}
                    </p>
                  </div>

                  <div class="flex flex-col items-end gap-1">
                    <span
                      data-testid="suggestion-score-badge"
                      [attr.aria-label]="
                        'ROOMMATES.SUGGESTIONS.SCORE_ARIA'
                          | transloco
                            : {
                                score: item.score.totalScore,
                                tier:
                                  ('ROOMMATES.SUGGESTIONS.TIERS.' + scoreTier(item.score.totalScore)
                                    | transloco),
                              }
                      "
                      [class]="scoreBadgeClasses(item.score.totalScore)"
                    >
                      <span class="font-extrabold">{{ item.score.totalScore }}</span>
                      <span>
                        {{ 'ROOMMATES.SUGGESTIONS.TIERS.' + scoreTier(item.score.totalScore) | transloco }}
                      </span>
                    </span>
                    @if (item.score.differentCityCapApplied) {
                      <span
                        class="rounded-full border border-amber-300 bg-amber-50 ps-2 pe-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                      >
                        {{ 'ROOMMATES.SUGGESTIONS.CAPPED_BADGE' | transloco }}
                      </span>
                    }
                  </div>
                </div>

                <dl class="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 ps-3 pe-3 py-3 text-xs dark:bg-slate-800/60">
                  <div>
                    <dt class="font-semibold text-slate-500 dark:text-slate-400">
                      {{ 'ROOMMATES.SUGGESTIONS.BUDGET_LABEL' | transloco }}
                    </dt>
                    <dd class="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      @if (item.budgetMin === item.budgetMax) {
                        <bdi>{{ item.budgetMin | localizedCurrency: item.budgetCurrency }}</bdi>
                      } @else {
                        <bdi>{{ item.budgetMin | localizedCurrency: item.budgetCurrency }}</bdi>
                        –
                        <bdi>{{ item.budgetMax | localizedCurrency: item.budgetCurrency }}</bdi>
                      }
                    </dd>
                  </div>
                  <div>
                    <dt class="font-semibold text-slate-500 dark:text-slate-400">
                      {{ 'ROOMMATES.SUGGESTIONS.MOVE_IN_LABEL' | transloco }}
                    </dt>
                    <dd class="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      {{ item.moveInDate | date: 'mediumDate' : undefined : dateLocale() }}
                    </dd>
                  </div>
                </dl>

                @if (item.lifestyleTags.length > 0) {
                  <ul class="flex flex-wrap gap-1.5">
                    @for (tag of item.lifestyleTags; track tag) {
                      <li
                        class="rounded-full border border-slate-200 bg-slate-100 ps-2.5 pe-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {{ 'ROOMMATES.TAGS.' + tag | transloco }}
                      </li>
                    }
                  </ul>
                }

                @if (item.bio?.trim(); as bioText) {
                  <p class="line-clamp-3 text-sm text-slate-700 dark:text-slate-300">
                    {{ bioText }}
                  </p>
                }
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  data-testid="suggestion-why-btn"
                  [attr.aria-expanded]="isExpanded(item.profileId)"
                  [attr.aria-controls]="'score-breakdown-' + item.profileId"
                  (click)="toggleBreakdown(item.profileId)"
                  class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg ps-2 pe-2 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                >
                  <span>
                    {{
                      (isExpanded(item.profileId)
                        ? 'ROOMMATES.SUGGESTIONS.BREAKDOWN.TOGGLE_HIDE'
                        : 'ROOMMATES.SUGGESTIONS.BREAKDOWN.TOGGLE_SHOW') | transloco
                    }}
                  </span>
                </button>

                <a
                  routerLink="/roommates/conversations/new"
                  [queryParams]="{ recipientId: item.tenantId, name: item.displayName }"
                  data-testid="suggestion-message-btn"
                  class="inline-flex items-center justify-center rounded-lg bg-emerald-600 ps-3 pe-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {{ 'ROOMMATES.SUGGESTIONS.CONTACT_BTN' | transloco }}
                </a>
              </div>

              @if (isExpanded(item.profileId)) {
                  <div
                    [id]="'score-breakdown-' + item.profileId"
                    data-testid="suggestion-breakdown-panel"
                    class="mt-3 space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/80 ps-3.5 pe-3.5 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div data-testid="breakdown-row-city" class="space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-medium text-slate-700 dark:text-slate-200">
                          {{ 'ROOMMATES.SUGGESTIONS.BREAKDOWN.CITY' | transloco }}
                        </span>
                        <span class="font-bold text-slate-900 dark:text-slate-100">
                          {{ item.score.cityScore }} / {{ item.score.cityMax }}
                        </span>
                      </div>
                      <div aria-hidden="true" class="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          class="h-full rounded-full bg-emerald-500"
                          [style.width.%]="progressPercent(item.score.cityScore, item.score.cityMax)"
                        ></div>
                      </div>
                    </div>

                    <div data-testid="breakdown-row-budget" class="space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-medium text-slate-700 dark:text-slate-200">
                          {{ 'ROOMMATES.SUGGESTIONS.BREAKDOWN.BUDGET' | transloco }}
                        </span>
                        <span class="font-bold text-slate-900 dark:text-slate-100">
                          {{ item.score.budgetScore }} / {{ item.score.budgetMax }}
                        </span>
                      </div>
                      <div aria-hidden="true" class="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          class="h-full rounded-full bg-emerald-500"
                          [style.width.%]="progressPercent(item.score.budgetScore, item.score.budgetMax)"
                        ></div>
                      </div>
                    </div>

                    <div data-testid="breakdown-row-movein" class="space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-medium text-slate-700 dark:text-slate-200">
                          {{ 'ROOMMATES.SUGGESTIONS.BREAKDOWN.MOVE_IN' | transloco }}
                        </span>
                        <span class="font-bold text-slate-900 dark:text-slate-100">
                          {{ item.score.moveInScore }} / {{ item.score.moveInMax }}
                        </span>
                      </div>
                      <div aria-hidden="true" class="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          class="h-full rounded-full bg-emerald-500"
                          [style.width.%]="progressPercent(item.score.moveInScore, item.score.moveInMax)"
                        ></div>
                      </div>
                    </div>

                    <div data-testid="breakdown-row-lifestyle" class="space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-medium text-slate-700 dark:text-slate-200">
                          {{ 'ROOMMATES.SUGGESTIONS.BREAKDOWN.LIFESTYLE' | transloco }}
                        </span>
                        <span class="font-bold text-slate-900 dark:text-slate-100">
                          {{ item.score.lifestyleScore }} / {{ item.score.lifestyleMax }}
                        </span>
                      </div>
                      <div aria-hidden="true" class="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          class="h-full rounded-full bg-emerald-500"
                          [style.width.%]="progressPercent(item.score.lifestyleScore, item.score.lifestyleMax)"
                        ></div>
                      </div>
                    </div>

                    @if (item.score.conflictPenalty > 0) {
                      <div
                        data-testid="breakdown-conflict-penalty"
                        class="flex items-center justify-between gap-2 rounded-lg bg-rose-50 ps-2.5 pe-2.5 py-1.5 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                      >
                        <span class="font-medium">
                          {{ 'ROOMMATES.SUGGESTIONS.BREAKDOWN.CONFLICT_PENALTY' | transloco }}
                        </span>
                        <span
                          dir="ltr"
                          class="font-bold"
                          [attr.aria-label]="
                            'ROOMMATES.SUGGESTIONS.BREAKDOWN.CONFLICT_PENALTY_ARIA'
                              | transloco: { penalty: item.score.conflictPenalty }
                          "
                        >
                          −{{ item.score.conflictPenalty }}
                        </span>
                      </div>
                    }

                    @if (item.score.differentCityCapApplied) {
                      <p
                        data-testid="breakdown-different-city-cap"
                        class="rounded-lg border border-amber-200 bg-amber-50 ps-2.5 pe-2.5 py-1.5 font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                      >
                        {{
                          'ROOMMATES.SUGGESTIONS.BREAKDOWN.DIFFERENT_CITY_CAP_NOTE'
                            | transloco: { cap: item.score.differentCityCap }
                        }}
                      </p>
                    }
                  </div>
                }
            </article>
          }
        </div>

        @if (totalPages() > 1) {
          <nav
            data-testid="suggestions-pagination"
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
                data-testid="suggestions-prev-page"
                [disabled]="page() <= 0 || loading()"
                (click)="goToPage(page() - 1)"
                class="cursor-pointer rounded-lg border border-slate-300 bg-white ps-3 pe-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {{ 'ROOMMATES.SUGGESTIONS.PAGINATION.PREVIOUS' | transloco }}
              </button>
              <button
                type="button"
                data-testid="suggestions-next-page"
                [disabled]="page() >= totalPages() - 1 || loading()"
                (click)="goToPage(page() + 1)"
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
export class SuggestedMatchesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly language = inject(LanguageService);
  private readonly suggestionService = inject(RoommateSuggestionService);
  private readonly profileService = inject(RoommateProfileService);

  readonly pageSize = 20;
  readonly dateLocale = computed(() => (this.language.currentLang() === 'ar' ? 'ar' : 'en-US'));

  readonly scope = signal<SuggestionScope>('city');
  readonly minScore = signal<number>(0);
  readonly page = signal<number>(0);

  readonly loading = signal<boolean>(true);
  readonly noProfile = signal<boolean>(false);
  readonly loadError = signal<boolean>(false);
  readonly loadErrorDetail = signal<string | null>(null);
  readonly suggestions = signal<RoommateSuggestionResponse[]>([]);
  readonly totalElements = signal<number>(0);
  readonly totalPages = signal<number>(0);
  readonly myProfile = signal<RoommateProfileResponse | null>(null);
  readonly expandedIds = signal<ReadonlySet<number>>(new Set());
  readonly togglingActive = signal<boolean>(false);
  readonly toggleError = signal<boolean>(false);
  readonly toggleErrorDetail = signal<string | null>(null);

  readonly rangeStart = computed(() => this.page() * this.pageSize + 1);
  readonly rangeEnd = computed(() =>
    Math.min(this.page() * this.pageSize + this.suggestions().length, this.totalElements()),
  );

  private readonly lang$ = toObservable(this.language.currentLang);
  private profileSub: Subscription | null = null;
  private toggleSub: Subscription | null = null;
  private reloadTrigger = signal<number>(0);
  private readonly reload$ = toObservable(this.reloadTrigger);

  ngOnInit(): void {
    this.loadMyProfile();

    combineLatest([this.route.queryParamMap, this.lang$, this.reload$])
      .pipe(
        map(([paramMap, lang, tick]) => ({
          ...this.parseQueryParams(paramMap),
          lang,
          tick,
        })),
        distinctUntilChanged(
          (a, b) =>
            a.scope === b.scope &&
            a.minScore === b.minScore &&
            a.page === b.page &&
            a.lang === b.lang &&
            a.tick === b.tick,
        ),
        switchMap((q) => {
          this.scope.set(q.scope);
          this.minScore.set(q.minScore);
          this.page.set(q.page);
          this.expandedIds.set(new Set());
          this.loading.set(true);
          this.loadError.set(false);
          this.loadErrorDetail.set(null);

          return this.suggestionService
            .getSuggestions({
              page: q.page,
              size: this.pageSize,
              scope: q.scope,
              minScore: q.minScore,
            })
            .pipe(
              map((res) => ({ ok: true as const, res, query: q })),
              catchError((err: unknown) => of({ ok: false as const, err, query: q })),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((outcome) => {
        if (this.noProfile()) {
          this.loading.set(false);
          return;
        }
        if (outcome.ok) {
          this.handleSuggestionsLoaded(outcome.res, outcome.query);
        } else {
          this.handleSuggestionsError(outcome.err);
        }
      });

    this.destroyRef.onDestroy(() => {
      this.profileSub?.unsubscribe();
      this.toggleSub?.unsubscribe();
    });
  }

  switchToAllCities(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { scope: 'all', minScore: 0, page: 0 },
      queryParamsHandling: 'merge',
    });
  }

  resetFilters(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { scope: 'city', minScore: 0, page: 0 },
      queryParamsHandling: 'merge',
    });
  }

  toggleActive(): void {
    const current = this.myProfile();
    if (!current || this.togglingActive()) {
      return;
    }
    this.profileSub?.unsubscribe();
    this.toggleSub?.unsubscribe();
    this.togglingActive.set(true);
    this.toggleError.set(false);
    this.toggleErrorDetail.set(null);

    this.toggleSub = this.suggestionService.setActive(!current.active).subscribe({
      next: (updated) => {
        this.myProfile.set(updated);
        this.togglingActive.set(false);
      },
      error: (err: unknown) => {
        this.togglingActive.set(false);
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.markNoProfile();
          return;
        }
        this.toggleError.set(true);
        this.toggleErrorDetail.set(this.extractProblemDetail(err));
      },
    });
  }

  dismissToggleError(): void {
    this.toggleError.set(false);
    this.toggleErrorDetail.set(null);
  }

  setScope(nextScope: SuggestionScope): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { scope: nextScope, page: 0 },
      queryParamsHandling: 'merge',
    });
  }

  onMinScoreChange(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    const parsed = this.parseMinScore(raw);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { minScore: parsed, page: 0 },
      queryParamsHandling: 'merge',
    });
  }

  goToPage(targetPage: number): void {
    const safePage = Math.max(0, targetPage);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: safePage },
      queryParamsHandling: 'merge',
    });
  }

  retry(): void {
    if (this.myProfile() === null && !this.noProfile()) {
      this.loadMyProfile();
    }
    this.reloadTrigger.update((n) => n + 1);
  }

  scoreTier(totalScore: number): ScoreTier {
    if (totalScore >= 80) {
      return 'EXCELLENT';
    }
    if (totalScore >= 60) {
      return 'GOOD';
    }
    if (totalScore >= 40) {
      return 'FAIR';
    }
    return 'LOW';
  }

  isExpanded(profileId: number): boolean {
    return this.expandedIds().has(profileId);
  }

  toggleBreakdown(profileId: number): void {
    this.expandedIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(profileId)) {
        next.delete(profileId);
      } else {
        next.add(profileId);
      }
      return next;
    });
  }

  progressPercent(score: number, max: number): number {
    if (max <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(100, Math.round((score / max) * 100)));
  }

  scoreBadgeClasses(totalScore: number): string {
    const base =
      'inline-flex items-center gap-1.5 rounded-full ps-3 pe-3 py-1 text-xs font-semibold';
    switch (this.scoreTier(totalScore)) {
      case 'EXCELLENT':
        return `${base} bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200`;
      case 'GOOD':
        return `${base} bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200`;
      case 'FAIR':
        return `${base} bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200`;
      case 'LOW':
        return `${base} bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200`;
    }
  }

  private loadMyProfile(): void {
    this.profileSub?.unsubscribe();
    this.profileSub = this.profileService.getMyProfile().subscribe({
      next: (profile) => {
        if (!this.noProfile()) {
          this.myProfile.set(profile);
        }
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.markNoProfile();
        }
      },
    });
  }

  private handleSuggestionsLoaded(
    res: RoommateSuggestionPageResponse,
    query: NormalizedQuery,
  ): void {
    if (res.content.length === 0 && res.totalElements > 0 && query.page > 0) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { page: 0 },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
      return;
    }

    this.suggestions.set(res.content);
    this.totalElements.set(res.totalElements);
    this.totalPages.set(res.totalPages);
    this.loading.set(false);
  }

  private handleSuggestionsError(err: unknown): void {
    if (err instanceof HttpErrorResponse && err.status === 404) {
      this.markNoProfile();
      this.loading.set(false);
      return;
    }
    this.loadError.set(true);
    this.loadErrorDetail.set(this.extractProblemDetail(err));
    this.loading.set(false);
  }

  private markNoProfile(): void {
    this.noProfile.set(true);
    this.myProfile.set(null);
    this.loadError.set(false);
    this.loadErrorDetail.set(null);
    this.profileSub?.unsubscribe();
  }

  private parseQueryParams(paramMap: ParamMap): Omit<NormalizedQuery, 'lang'> {
    const scopeRaw = paramMap.get('scope');
    const scope: SuggestionScope = scopeRaw === 'all' ? 'all' : 'city';
    const minScore = this.parseMinScore(paramMap.get('minScore'));
    const page = this.parsePage(paramMap.get('page'));
    return { scope, minScore, page };
  }

  private parseMinScore(raw: string | null): number {
    if (!raw || !/^\d+$/.test(raw)) {
      return 0;
    }
    const n = Number(raw);
    return Number.isSafeInteger(n) && ALLOWED_MIN_SCORES.has(n) ? n : 0;
  }

  private parsePage(raw: string | null): number {
    if (!raw || !/^\d+$/.test(raw)) {
      return 0;
    }
    const n = Number(raw);
    return Number.isSafeInteger(n) && n >= 0 ? n : 0;
  }

  private extractProblemDetail(err: unknown): string | null {
    if (err instanceof HttpErrorResponse && err.error && typeof err.error === 'object') {
      const detail = (err.error as Partial<ProblemDetail>).detail;
      if (typeof detail === 'string' && detail.trim().length > 0) {
        return detail.trim();
      }
    }
    return null;
  }
}
