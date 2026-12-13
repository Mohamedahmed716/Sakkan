import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subscription } from 'rxjs';
import { ProblemDetail } from '../../../core/api/models/problem-detail.model';
import { AppLang, LanguageService } from '../../../core/services/language.service';
import { UiButtonComponent } from '../../../shared/components/ui-button/ui-button.component';
import {
  BudgetCurrency,
  CONTRADICTORY_TAG_MAP,
  LIFESTYLE_TAGS,
  LifestyleTag,
  LocationOption,
  RoommateProfileResponse,
  UpsertRoommateProfileRequest,
} from '../models/roommate.model';
import { RoommateProfileService } from '../services/roommate-profile.service';

const BIO_MAX_LENGTH = 500;
const BUDGET_MAX_LIMIT = 9999999999.99;

// Compute YYYY-MM-DD from local calendar fields so late-night/early-morning UTC offsets never shift today.
function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parsePositiveId(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : null;
}

function maxTwoDecimalsValidator(control: AbstractControl): ValidationErrors | null {
  if (control.value === null || control.value === undefined || control.value === '') {
    return null;
  }
  const raw = String(control.value).trim();
  if (raw.length === 0) {
    return null;
  }
  return /^-?\d+(\.\d{1,2})?$/.test(raw) ? null : { maxDecimals: true };
}

function notInPastLocalDateValidator(control: AbstractControl): ValidationErrors | null {
  if (typeof control.value !== 'string' || control.value.trim().length === 0) {
    return null;
  }
  return control.value >= formatLocalIsoDate(new Date()) ? null : { pastDate: true };
}

function budgetRangeValidator(group: AbstractControl): ValidationErrors | null {
  const minRaw = group.get('budgetMin')?.value;
  const maxRaw = group.get('budgetMax')?.value;
  if (minRaw === null || minRaw === undefined || minRaw === '' || maxRaw === null || maxRaw === undefined || maxRaw === '') {
    return null;
  }
  const min = Number(minRaw);
  const max = Number(maxRaw);
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return null;
  }
  return max >= min ? null : { budgetRange: true };
}

@Component({
  selector: 'app-roommate-profile-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslocoPipe, UiButtonComponent],
  template: `
    <div
      class="rounded-2xl border border-slate-200 bg-white ps-6 pe-6 py-6 text-start shadow-2xs transition-colors dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="mb-6">
        <h2 class="text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
          {{ (isEditMode() ? 'ROOMMATES.FORM.EDIT_TITLE' : 'ROOMMATES.FORM.CREATE_TITLE') | transloco }}
        </h2>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {{ (isEditMode() ? 'ROOMMATES.FORM.EDIT_SUBTITLE' : 'ROOMMATES.FORM.CREATE_SUBTITLE') | transloco }}
        </p>
      </div>

      @if (locationsError()) {
        <div
          role="alert"
          data-testid="roommate-locations-error"
          class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-s-4 border-amber-500 bg-amber-50 ps-4 pe-4 py-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <span>{{ 'ROOMMATES.ERRORS.LOCATIONS_LOAD_ERROR' | transloco }}</span>
          <app-ui-button variant="outline" (clicked)="retryLocations()">
            {{ 'ROOMMATES.ACTIONS.RETRY' | transloco }}
          </app-ui-button>
        </div>
      }

      @if (submitErrorKey()) {
        <div
          role="alert"
          data-testid="roommate-form-error"
          class="mb-5 rounded-xl border-s-4 border-rose-600 bg-rose-50 ps-4 pe-4 py-3 text-sm text-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <p class="font-medium">{{ submitErrorKey()! | transloco }}</p>
          @if (submitErrorDetail()) {
            <p class="mt-1 text-xs opacity-90">{{ submitErrorDetail() }}</p>
          }
        </div>
      }

      <form
        [formGroup]="form"
        (ngSubmit)="onSubmit()"
        data-testid="roommate-profile-form"
        class="space-y-6"
        novalidate
      >
        <fieldset class="space-y-4">
          <legend class="text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100">
            {{ 'ROOMMATES.SECTIONS.LOCATION' | transloco }}
          </legend>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                for="roommateGovernorate"
                class="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                {{ 'ROOMMATES.FORM.GOVERNORATE_LABEL' | transloco }}
              </label>
              <select
                id="roommateGovernorate"
                formControlName="governorateId"
                data-testid="roommate-governorate"
                (change)="onGovernorateChange()"
                class="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50/50 ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
              >
                <option value="">{{ 'ROOMMATES.FORM.GOVERNORATE_PLACEHOLDER' | transloco }}</option>
                @for (gov of governorates(); track gov.id) {
                  <option [value]="gov.id" [selected]="isSelectedGovernorate(gov.id)">
                    {{ gov.name }}
                  </option>
                }
              </select>
              @if (showControlError('governorateId')) {
                <p class="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {{ 'ROOMMATES.VALIDATION.GOVERNORATE_REQUIRED' | transloco }}
                </p>
              }
            </div>

            <div>
              <label
                for="roommateCity"
                class="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                {{ 'ROOMMATES.FORM.CITY_LABEL' | transloco }}
              </label>
              <select
                id="roommateCity"
                formControlName="cityId"
                data-testid="roommate-city"
                class="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50/50 ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
              >
                <option value="">{{ cityPlaceholderKey() | transloco }}</option>
                @for (city of cities(); track city.id) {
                  <option [value]="city.id" [selected]="isSelectedCity(city.id)">
                    {{ city.name }}
                  </option>
                }
              </select>
              @if (showControlError('cityId')) {
                <p class="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {{ 'ROOMMATES.VALIDATION.CITY_REQUIRED' | transloco }}
                </p>
              }
            </div>
          </div>
        </fieldset>

        <fieldset class="space-y-4">
          <legend class="text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100">
            {{ 'ROOMMATES.SECTIONS.BUDGET_AND_TIMING' | transloco }}
          </legend>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                for="roommateCurrency"
                class="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                {{ 'ROOMMATES.FORM.CURRENCY_LABEL' | transloco }}
              </label>
              <select
                id="roommateCurrency"
                formControlName="budgetCurrency"
                data-testid="roommate-currency"
                class="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50/50 ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
              >
                <option value="EGP">{{ 'ROOMMATES.FORM.CURRENCY_EGP' | transloco }}</option>
                <option value="USD">{{ 'ROOMMATES.FORM.CURRENCY_USD' | transloco }}</option>
              </select>
            </div>

            <div>
              <label
                for="roommateBudgetMin"
                class="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                {{ 'ROOMMATES.FORM.BUDGET_MIN_LABEL' | transloco }}
              </label>
              <input
                id="roommateBudgetMin"
                type="number"
                min="0.01"
                step="0.01"
                formControlName="budgetMin"
                data-testid="roommate-budget-min"
                class="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50/50 ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
              />
              @if (budgetMinErrorKey(); as minErr) {
                <p class="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {{ minErr | transloco }}
                </p>
              }
            </div>

            <div>
              <label
                for="roommateBudgetMax"
                class="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                {{ 'ROOMMATES.FORM.BUDGET_MAX_LABEL' | transloco }}
              </label>
              <input
                id="roommateBudgetMax"
                type="number"
                min="0.01"
                step="0.01"
                formControlName="budgetMax"
                data-testid="roommate-budget-max"
                class="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50/50 ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
              />
              @if (budgetMaxErrorKey(); as maxErr) {
                <p class="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {{ maxErr | transloco }}
                </p>
              }
            </div>

            <div>
              <label
                for="roommateMoveInDate"
                class="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                {{ 'ROOMMATES.FORM.MOVE_IN_DATE_LABEL' | transloco }}
              </label>
              <input
                id="roommateMoveInDate"
                type="date"
                [min]="todayIso"
                formControlName="moveInDate"
                data-testid="roommate-move-in-date"
                class="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50/50 ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
              />
              @if (moveInErrorKey(); as dateErr) {
                <p class="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {{ dateErr | transloco }}
                </p>
              }
            </div>
          </div>

          @if (showBudgetRangeError()) {
            <p class="text-xs font-medium text-rose-700 dark:text-rose-300">
              {{ 'ROOMMATES.VALIDATION.BUDGET_RANGE' | transloco }}
            </p>
          }
        </fieldset>

        <fieldset class="space-y-3">
          <legend class="text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100">
            {{ 'ROOMMATES.FORM.LIFESTYLE_LABEL' | transloco }}
          </legend>
          <p class="text-xs text-slate-600 dark:text-slate-400">
            {{ 'ROOMMATES.FORM.LIFESTYLE_HINT' | transloco }}
          </p>

          <div class="flex flex-wrap gap-2">
            @for (tag of allTags; track tag) {
              <button
                type="button"
                [attr.aria-pressed]="isTagSelected(tag)"
                [attr.data-testid]="'tag-' + tag"
                (click)="toggleTag(tag)"
                [class]="
                  isTagSelected(tag)
                    ? 'cursor-pointer rounded-full border border-emerald-600 bg-emerald-600 ps-3.5 pe-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600'
                    : 'cursor-pointer rounded-full border border-slate-300 bg-white ps-3.5 pe-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-600'
                "
              >
                {{ 'ROOMMATES.TAGS.' + tag | transloco }}
              </button>
            }
          </div>

          @if (swapNotice(); as notice) {
            <p
              role="status"
              data-testid="roommate-tag-swap-notice"
              class="rounded-xl border-s-4 border-emerald-600 bg-emerald-50 ps-3.5 pe-3.5 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              {{
                'ROOMMATES.FORM.TAG_SWAPPED'
                  | transloco
                    : {
                        removed: ('ROOMMATES.TAGS.' + notice.removed | transloco),
                        selected: ('ROOMMATES.TAGS.' + notice.selected | transloco),
                      }
              }}
            </p>
          }
        </fieldset>

        <fieldset class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <label
              for="roommateBio"
              class="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              {{ 'ROOMMATES.FORM.BIO_LABEL' | transloco }}
            </label>
            <span class="text-xs text-slate-500 dark:text-slate-400">
              {{ 'ROOMMATES.FORM.BIO_COUNTER' | transloco: { count: bioLength() } }}
            </span>
          </div>
          <textarea
            id="roommateBio"
            rows="4"
            formControlName="bio"
            data-testid="roommate-bio"
            [placeholder]="'ROOMMATES.FORM.BIO_PLACEHOLDER' | transloco"
            class="block w-full rounded-xl border border-slate-300 bg-slate-50/50 ps-3.5 pe-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
          ></textarea>
          @if (showControlError('bio')) {
            <p class="text-xs font-medium text-rose-700 dark:text-rose-300">
              {{ 'ROOMMATES.VALIDATION.BIO_MAX_LENGTH' | transloco }}
            </p>
          }
        </fieldset>

        <div class="flex flex-wrap items-center justify-end gap-3 pt-2">
          @if (showCancel()) {
            <app-ui-button
              variant="outline"
              type="button"
              data-testid="roommate-cancel"
              [disabled]="submitting()"
              (clicked)="cancelled.emit()"
            >
              {{ 'ROOMMATES.ACTIONS.CANCEL' | transloco }}
            </app-ui-button>
          }

          <app-ui-button
            variant="primary"
            type="submit"
            data-testid="roommate-submit"
            [disabled]="submitting()"
          >
            {{
              (submitting()
                ? 'ROOMMATES.ACTIONS.SAVING'
                : isEditMode()
                  ? 'ROOMMATES.ACTIONS.SAVE_CHANGES'
                  : 'ROOMMATES.ACTIONS.CREATE_SUBMIT') | transloco
            }}
          </app-ui-button>
        </div>
      </form>
    </div>
  `,
})
export class RoommateProfileFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly profileService = inject(RoommateProfileService);
  private readonly languageService = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialProfile = input<RoommateProfileResponse | null>(null);
  readonly showCancel = input<boolean>(false);

  readonly saved = output<RoommateProfileResponse>();
  readonly cancelled = output<void>();
  readonly conflictDetected = output<void>();

  protected readonly allTags = LIFESTYLE_TAGS;
  protected readonly todayIso = formatLocalIsoDate(new Date());

  protected readonly governorates = signal<LocationOption[]>([]);
  protected readonly cities = signal<LocationOption[]>([]);
  protected readonly loadingCities = signal(false);
  protected readonly locationsError = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly submitErrorKey = signal<string | null>(null);
  protected readonly submitErrorDetail = signal<string | null>(null);
  protected readonly selectedTags = signal<LifestyleTag[]>([]);
  protected readonly swapNotice = signal<{ removed: LifestyleTag; selected: LifestyleTag } | null>(null);

  protected readonly isEditMode = computed(() => this.initialProfile() !== null);

  protected readonly form = this.fb.group(
    {
      governorateId: this.fb.nonNullable.control('', [Validators.required]),
      cityId: this.fb.nonNullable.control({ value: '', disabled: true }, [Validators.required]),
      budgetCurrency: this.fb.nonNullable.control<BudgetCurrency>('EGP', [Validators.required]),
      budgetMin: this.fb.control<number | null>(null, [
        Validators.required,
        Validators.min(0.01),
        Validators.max(BUDGET_MAX_LIMIT),
        maxTwoDecimalsValidator,
      ]),
      budgetMax: this.fb.control<number | null>(null, [
        Validators.required,
        Validators.min(0.01),
        Validators.max(BUDGET_MAX_LIMIT),
        maxTwoDecimalsValidator,
      ]),
      moveInDate: this.fb.nonNullable.control('', [Validators.required, notInPastLocalDateValidator]),
      bio: this.fb.nonNullable.control('', [Validators.maxLength(BIO_MAX_LENGTH)]),
    },
    { validators: [budgetRangeValidator] },
  );

  private govsSub: Subscription | null = null;
  private citiesSub: Subscription | null = null;
  private submitSub: Subscription | null = null;
  private lastLoadedLang: AppLang | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.govsSub?.unsubscribe();
      this.citiesSub?.unsubscribe();
      this.submitSub?.unsubscribe();
    });

    effect(() => {
      const profile = this.initialProfile();
      untracked(() => this.applyInitialProfile(profile));
    });

    effect(() => {
      const lang = this.languageService.currentLang();
      untracked(() => {
        const isLanguageSwitch = this.lastLoadedLang !== null && this.lastLoadedLang !== lang;
        this.lastLoadedLang = lang;
        this.loadGovernorates();
        if (isLanguageSwitch) {
          // Reload localized cities for the selected governorate without resetting user selections or edits.
          const govId = parsePositiveId(this.form.controls.governorateId.value);
          if (govId !== null) {
            const currentCityId = parsePositiveId(this.form.controls.cityId.value);
            this.loadCities(govId, currentCityId);
          }
        }
      });
    });
  }

  protected cityPlaceholderKey(): string {
    if (parsePositiveId(this.form.controls.governorateId.value) === null) {
      return 'ROOMMATES.FORM.CITY_SELECT_GOVERNORATE_FIRST';
    }
    if (this.loadingCities()) {
      return 'ROOMMATES.FORM.CITY_LOADING';
    }
    if (this.cities().length === 0) {
      return 'ROOMMATES.FORM.CITY_EMPTY';
    }
    return 'ROOMMATES.FORM.CITY_PLACEHOLDER';
  }

  protected isSelectedGovernorate(id: number): boolean {
    return String(id) === this.form.controls.governorateId.value;
  }

  protected isSelectedCity(id: number): boolean {
    return String(id) === this.form.controls.cityId.value;
  }

  protected bioLength(): number {
    return (this.form.controls.bio.value ?? '').length;
  }

  protected isTagSelected(tag: LifestyleTag): boolean {
    return this.selectedTags().includes(tag);
  }

  protected toggleTag(tag: LifestyleTag): void {
    const current = this.selectedTags();
    if (current.includes(tag)) {
      this.selectedTags.set(current.filter((t) => t !== tag));
      this.swapNotice.set(null);
      return;
    }

    const opposite = CONTRADICTORY_TAG_MAP[tag];
    if (opposite && current.includes(opposite)) {
      this.selectedTags.set([...current.filter((t) => t !== opposite), tag]);
      this.swapNotice.set({ removed: opposite, selected: tag });
      return;
    }

    this.selectedTags.set([...current, tag]);
    this.swapNotice.set(null);
  }

  protected onGovernorateChange(): void {
    const govId = parsePositiveId(this.form.controls.governorateId.value);
    this.citiesSub?.unsubscribe();
    this.citiesSub = null;
    this.cities.set([]);
    this.form.controls.cityId.setValue('', { emitEvent: false });
    this.form.controls.cityId.markAsUntouched();

    if (govId === null) {
      this.loadingCities.set(false);
      this.form.controls.cityId.disable({ emitEvent: false });
      return;
    }

    this.form.controls.cityId.enable({ emitEvent: false });
    this.loadCities(govId, null);
  }

  protected retryLocations(): void {
    this.locationsError.set(false);
    this.loadGovernorates();
    const govId = parsePositiveId(this.form.controls.governorateId.value);
    if (govId !== null) {
      this.loadCities(govId, parsePositiveId(this.form.controls.cityId.value));
    }
  }

  protected showControlError(
    controlName: 'governorateId' | 'cityId' | 'bio',
  ): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || this.submitted());
  }

  protected budgetMinErrorKey(): string | null {
    const control = this.form.controls.budgetMin;
    if (!control.invalid || !(control.touched || this.submitted())) {
      return null;
    }
    if (control.hasError('required')) {
      return 'ROOMMATES.VALIDATION.BUDGET_MIN_REQUIRED';
    }
    if (control.hasError('min')) {
      return 'ROOMMATES.VALIDATION.BUDGET_MIN_POSITIVE';
    }
    if (control.hasError('maxDecimals')) {
      return 'ROOMMATES.VALIDATION.BUDGET_DECIMALS';
    }
    return 'ROOMMATES.VALIDATION.BUDGET_MIN_POSITIVE';
  }

  protected budgetMaxErrorKey(): string | null {
    const control = this.form.controls.budgetMax;
    if (!control.invalid || !(control.touched || this.submitted())) {
      return null;
    }
    if (control.hasError('required')) {
      return 'ROOMMATES.VALIDATION.BUDGET_MAX_REQUIRED';
    }
    if (control.hasError('min')) {
      return 'ROOMMATES.VALIDATION.BUDGET_MAX_POSITIVE';
    }
    if (control.hasError('maxDecimals')) {
      return 'ROOMMATES.VALIDATION.BUDGET_DECIMALS';
    }
    return 'ROOMMATES.VALIDATION.BUDGET_MAX_POSITIVE';
  }

  protected showBudgetRangeError(): boolean {
    return (
      this.form.hasError('budgetRange') &&
      (this.submitted() ||
        this.form.controls.budgetMin.touched ||
        this.form.controls.budgetMax.touched)
    );
  }

  protected moveInErrorKey(): string | null {
    const control = this.form.controls.moveInDate;
    if (!control.invalid || !(control.touched || this.submitted())) {
      return null;
    }
    if (control.hasError('required')) {
      return 'ROOMMATES.VALIDATION.MOVE_IN_REQUIRED';
    }
    if (control.hasError('pastDate')) {
      return 'ROOMMATES.VALIDATION.MOVE_IN_PAST';
    }
    return null;
  }

  protected onSubmit(): void {
    this.submitted.set(true);
    this.submitErrorKey.set(null);
    this.submitErrorDetail.set(null);
    this.form.markAllAsTouched();

    if (this.hasContradictoryTags()) {
      this.submitErrorKey.set('ROOMMATES.VALIDATION.CONTRADICTORY_TAGS');
      return;
    }

    if (this.form.invalid || this.submitting()) {
      return;
    }

    const raw = this.form.getRawValue();
    const cityId = parsePositiveId(raw.cityId);
    if (cityId === null || raw.budgetMin === null || raw.budgetMax === null) {
      return;
    }

    const trimmedBio = raw.bio.trim();
    const payload: UpsertRoommateProfileRequest = {
      cityId,
      budgetMin: Number(raw.budgetMin),
      budgetMax: Number(raw.budgetMax),
      budgetCurrency: raw.budgetCurrency,
      moveInDate: raw.moveInDate,
      lifestyleTags: [...this.selectedTags()],
      bio: trimmedBio.length > 0 ? trimmedBio : null,
    };

    this.submitting.set(true);
    this.submitSub?.unsubscribe();
    const request$ = this.isEditMode()
      ? this.profileService.updateMyProfile(payload)
      : this.profileService.createProfile(payload);

    this.submitSub = request$.subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.saved.emit(response);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.handleSubmitError(err);
      },
    });
  }

  private applyInitialProfile(profile: RoommateProfileResponse | null): void {
    this.submitted.set(false);
    this.submitErrorKey.set(null);
    this.submitErrorDetail.set(null);
    this.swapNotice.set(null);

    if (!profile) {
      this.form.reset(
        {
          governorateId: '',
          cityId: '',
          budgetCurrency: 'EGP',
          budgetMin: null,
          budgetMax: null,
          moveInDate: '',
          bio: '',
        },
        { emitEvent: false },
      );
      this.form.controls.cityId.disable({ emitEvent: false });
      this.cities.set([]);
      this.selectedTags.set([]);
      return;
    }

    this.form.controls.cityId.enable({ emitEvent: false });
    this.form.patchValue(
      {
        governorateId: String(profile.governorateId),
        cityId: String(profile.cityId),
        budgetCurrency: profile.budgetCurrency,
        budgetMin: profile.budgetMin,
        budgetMax: profile.budgetMax,
        moveInDate: profile.moveInDate,
        bio: profile.bio ?? '',
      },
      { emitEvent: false },
    );
    this.selectedTags.set([...profile.lifestyleTags]);
    this.loadCities(profile.governorateId, profile.cityId);
  }

  private loadGovernorates(): void {
    const selectedGov = this.form.controls.governorateId.value;
    this.govsSub?.unsubscribe();
    this.govsSub = this.profileService.getGovernorates().subscribe({
      next: (list) => {
        this.governorates.set(list);
        this.locationsError.set(false);
        if (selectedGov) {
          this.form.controls.governorateId.setValue(selectedGov, { emitEvent: false });
        }
      },
      error: () => {
        this.locationsError.set(true);
      },
    });
  }

  private loadCities(governorateId: number, preserveCityId: number | null): void {
    this.citiesSub?.unsubscribe();
    this.loadingCities.set(true);
    this.citiesSub = this.profileService.getCities(governorateId).subscribe({
      next: (list) => {
        this.cities.set(list);
        this.loadingCities.set(false);
        this.locationsError.set(false);
        if (preserveCityId !== null && list.some((c) => c.id === preserveCityId)) {
          this.form.controls.cityId.setValue(String(preserveCityId), { emitEvent: false });
        }
      },
      error: () => {
        this.loadingCities.set(false);
        this.locationsError.set(true);
      },
    });
  }

  private hasContradictoryTags(): boolean {
    const tags = this.selectedTags();
    return tags.some((tag) => {
      const opposite = CONTRADICTORY_TAG_MAP[tag];
      return opposite !== undefined && tags.includes(opposite);
    });
  }

  private handleSubmitError(err: unknown): void {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 409) {
        this.submitErrorKey.set('ROOMMATES.ERRORS.ALREADY_EXISTS');
        this.submitErrorDetail.set(null);
        this.conflictDetected.emit();
        return;
      }

      const problem = err.error as Partial<ProblemDetail> | null | undefined;
      if (problem && typeof problem === 'object') {
        const fieldErrors = problem.errors
          ? Object.values(problem.errors).filter(Boolean).join(' ')
          : null;
        this.submitErrorDetail.set(fieldErrors || problem.detail || null);
      }
    }
    this.submitErrorKey.set('ROOMMATES.ERRORS.SUBMIT_ERROR');
  }
}
