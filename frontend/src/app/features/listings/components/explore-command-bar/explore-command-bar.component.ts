import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideArrowUpDown,
  LucideBanknote,
  LucideCheck,
  LucideDynamicIcon,
  LucideMapPin,
  LucideSearch,
  LucideSlidersHorizontal,
} from '@lucide/angular';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LanguageService } from '../../../../core/services/language.service';
import {
  ExploreCurrencyFilter,
  ExplorePurpose,
  ExploreSortOption,
} from '../../models/explore-property.model';

type OpenPopover = 'loc' | 'price' | 'sort' | null;

interface SortChoice {
  readonly value: ExploreSortOption;
  readonly labelKey: string;
}

const SORT_CHOICES: readonly SortChoice[] = [
  { value: 'new', labelKey: 'EXPLORE.SORT_NEWEST' },
  { value: 'low', labelKey: 'EXPLORE.SORT_PRICE_LOW' },
  { value: 'high', labelKey: 'EXPLORE.SORT_PRICE_HIGH' },
  { value: 'area', labelKey: 'EXPLORE.SORT_LARGEST' },
];

@Component({
  selector: 'app-explore-command-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LucideDynamicIcon],
  template: `
    <form
      class="command"
      [class.has-open-pop]="openPopover() !== null"
      role="search"
      data-testid="explore-command-bar"
      (submit)="onSubmit($event)"
    >
      <label class="search">
        <svg [lucideIcon]="SearchIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
        <span class="sr-only">{{ 'EXPLORE.SEARCH' | transloco }}</span>
        <input
          type="search"
          [value]="query()"
          [placeholder]="'EXPLORE.SEARCH_PLACEHOLDER' | transloco"
          autocomplete="off"
          data-testid="command-search-input"
          (input)="onSearchInput($event)"
        />
      </label>

      <div
        class="seg"
        role="group"
        [attr.aria-label]="'EXPLORE.PURPOSE_ARIA' | transloco"
        data-testid="purpose-toggle"
      >
        <button
          type="button"
          [attr.aria-pressed]="purpose() === 'sale'"
          data-testid="purpose-sale"
          (click)="purposeChange.emit('sale')"
        >
          {{ 'EXPLORE.BUY' | transloco }}
        </button>
        <button
          type="button"
          [attr.aria-pressed]="purpose() === 'rent'"
          data-testid="purpose-rent"
          (click)="purposeChange.emit('rent')"
        >
          {{ 'EXPLORE.RENT' | transloco }}
        </button>
      </div>

      <span class="divider" aria-hidden="true"></span>

      <div class="controls-group">
        <div class="pill-wrap">
          <button
            type="button"
            class="pill"
            [attr.aria-expanded]="openPopover() === 'loc'"
            aria-haspopup="true"
            data-testid="location-popover-btn"
            (click)="togglePopover('loc', $event)"
          >
            <svg [lucideIcon]="MapPinIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
            <span class="pill-label">
              <span>{{ 'EXPLORE.LOCATION' | transloco }}</span>
              <b data-testid="location-pill-label">
                @if (governorate()) {
                  {{ district() ? governorate() + ' • ' + district() : governorate() }}
                } @else {
                  {{ 'EXPLORE.LOC_ANY' | transloco }}
                }
              </b>
            </span>
          </button>

          <div
            class="pop"
            [class.open]="openPopover() === 'loc'"
            data-testid="location-popover"
            (click)="$event.stopPropagation()"
          >
            <div class="field">
              <label for="explore-gov">{{ 'EXPLORE.GOVERNORATE' | transloco }}</label>
              <select
                id="explore-gov"
                class="select"
                [value]="governorate()"
                data-testid="gov-select"
                (change)="onGovernorateChange($event)"
              >
                <option value="">{{ 'EXPLORE.ANY_GOV' | transloco }}</option>
                @for (gov of governorates(); track gov) {
                  <option [value]="gov">{{ gov }}</option>
                }
              </select>
            </div>

            <div class="field">
              <label for="explore-dist">{{ 'EXPLORE.DISTRICT' | transloco }}</label>
              <select
                id="explore-dist"
                class="select"
                [disabled]="!governorate()"
                [value]="district()"
                data-testid="dist-select"
                (change)="onDistrictChange($event)"
              >
                <option value="">{{ 'EXPLORE.ANY_DIST' | transloco }}</option>
                @for (dist of availableDistricts(); track dist) {
                  <option [value]="dist">{{ dist }}</option>
                }
              </select>
            </div>
          </div>
        </div>

        <span class="divider inner-divider" aria-hidden="true"></span>

        <div class="pill-wrap">
          <button
            type="button"
            class="pill"
            [attr.aria-expanded]="openPopover() === 'price'"
            aria-haspopup="true"
            data-testid="price-popover-btn"
            (click)="togglePopover('price', $event)"
          >
            <svg [lucideIcon]="BanknoteIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
            <span class="pill-label">
              <span>{{ 'EXPLORE.PRICE' | transloco }}</span>
              <b data-testid="price-pill-label">
                @if (minPrice() || maxPrice()) {
                  {{ formattedPriceRange() }}
                } @else if (currency() !== 'any') {
                  {{ currency() }}
                } @else {
                  {{ 'EXPLORE.ANY_PRICE_LABEL' | transloco }}
                }
              </b>
            </span>
          </button>

          <div
            class="pop"
            [class.open]="openPopover() === 'price'"
            data-testid="price-popover"
            (click)="$event.stopPropagation()"
          >
            <div class="field">
              <span class="field-title">{{ 'EXPLORE.CURRENCY' | transloco }}</span>
              <div class="seg small" role="group" data-testid="currency-toggle">
                <button
                  type="button"
                  [attr.aria-pressed]="currency() === 'any'"
                  data-testid="currency-any"
                  (click)="currencyChange.emit('any')"
                >
                  {{ 'EXPLORE.ANY' | transloco }}
                </button>
                <button
                  type="button"
                  [attr.aria-pressed]="currency() === 'EGP'"
                  data-testid="currency-EGP"
                  (click)="currencyChange.emit('EGP')"
                >
                  EGP
                </button>
                <button
                  type="button"
                  [attr.aria-pressed]="currency() === 'USD'"
                  data-testid="currency-USD"
                  (click)="currencyChange.emit('USD')"
                >
                  USD
                </button>
              </div>
            </div>

            <div class="row">
              <div class="field">
                <label for="explore-min-p">{{ 'EXPLORE.MIN' | transloco }}</label>
                <input
                  id="explore-min-p"
                  class="input"
                  inputmode="numeric"
                  placeholder="0"
                  [value]="minPrice()"
                  data-testid="min-price-input"
                  (input)="onNumericInput('min', $event)"
                />
              </div>
              <div class="field">
                <label for="explore-max-p">{{ 'EXPLORE.MAX' | transloco }}</label>
                <input
                  id="explore-max-p"
                  class="input"
                  inputmode="numeric"
                  [placeholder]="'EXPLORE.NO_MAX' | transloco"
                  [value]="maxPrice()"
                  data-testid="max-price-input"
                  (input)="onNumericInput('max', $event)"
                />
              </div>
            </div>
          </div>
        </div>

        <span class="divider inner-divider" aria-hidden="true"></span>

        <div class="pill-wrap">
          <button
            #sortTrigger
            type="button"
            class="pill"
            [attr.aria-expanded]="openPopover() === 'sort'"
            aria-haspopup="listbox"
            aria-controls="explore-sort-listbox"
            data-testid="sort-popover-btn"
            (click)="togglePopover('sort', $event)"
            (keydown)="onSortTriggerKeyDown($event)"
          >
            <svg [lucideIcon]="ArrowUpDownIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
            <span class="pill-label">
              <span>{{ 'EXPLORE.SORT_BY' | transloco }}</span>
              <b data-testid="sort-pill-label">{{ currentSortLabelKey() | transloco }}</b>
            </span>
          </button>

          <div
            id="explore-sort-listbox"
            class="pop sort-pop"
            [class.open]="openPopover() === 'sort'"
            role="listbox"
            [attr.aria-label]="'EXPLORE.SORT_BY' | transloco"
            data-testid="sort-popover"
            (click)="$event.stopPropagation()"
            (keydown)="onSortListKeyDown($event)"
          >
            @for (choice of sortChoices; track choice.value; let i = $index) {
              <button
                #sortOptionBtn
                type="button"
                class="sort-opt"
                role="option"
                [attr.aria-selected]="sort() === choice.value"
                [attr.data-testid]="'sort-opt-' + choice.value"
                (click)="selectSort(choice.value)"
              >
                <span>{{ choice.labelKey | transloco }}</span>
                @if (sort() === choice.value) {
                  <svg
                    [lucideIcon]="CheckIcon"
                    [size]="16"
                    [strokeWidth]="2.2"
                    class="sort-check"
                    data-testid="sort-selected-check"
                    aria-hidden="true"
                  ></svg>
                }
              </button>
            }
          </div>
        </div>

        <button
          type="button"
          class="filters-btn"
          data-testid="open-filters-btn"
          (click)="onOpenFilters($event)"
        >
          <svg [lucideIcon]="SlidersHorizontalIcon" [size]="18" [strokeWidth]="2" aria-hidden="true"></svg>
          <span>{{ 'EXPLORE.ALL_FILTERS' | transloco }}</span>
          <span
            class="badge"
            [class.show]="activeFilterCount() > 0"
            data-testid="filter-count-badge"
          >
            {{ activeFilterCount() }}
          </span>
        </button>
      </div>
    </form>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 1180px;
    }
    .command {
      position: relative;
      z-index: 10;
      width: 100%;
      margin-top: 18px;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px;
      border-radius: 24px;
      background: var(--glass);
      border: 1px solid var(--line-strong);
      backdrop-filter: blur(22px) saturate(150%);
      -webkit-backdrop-filter: blur(22px) saturate(150%);
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.35);
      text-align: start;
    }
    .command.has-open-pop {
      z-index: 45;
    }
    .search {
      flex: 1 1 200px;
      min-width: 180px;
      display: flex;
      align-items: center;
      gap: 10px;
      height: 52px;
      padding: 0 16px;
      border-radius: 16px;
      background: var(--hover);
    }
    .search svg {
      color: var(--muted);
    }
    .search input {
      flex: 1;
      min-width: 0;
      background: transparent;
      border: 0;
      outline: none;
      font-size: 15px;
      color: var(--text);
    }
    .search input::placeholder {
      color: var(--faint);
    }
    .seg {
      display: flex;
      padding: 4px;
      border-radius: 14px;
      background: var(--hover);
      height: 52px;
      align-items: center;
      flex-shrink: 0;
    }
    .seg button {
      height: 44px;
      padding: 0 16px;
      border-radius: 11px;
      font-size: 14px;
      font-weight: 600;
      color: var(--muted);
      background: transparent;
      border: 0;
      cursor: pointer;
      transition: color 0.2s, background 0.2s;
    }
    .seg button[aria-pressed='true'] {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 0 0 1px var(--line-strong);
    }
    .seg.small {
      height: 40px;
    }
    .seg.small button {
      height: 32px;
      padding: 0 14px;
      font-size: 13px;
      flex: 1;
    }
    .controls-group {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .pill-wrap {
      position: relative;
    }
    .pill {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 52px;
      padding: 0 14px;
      border-radius: 16px;
      text-align: start;
      background: transparent;
      border: 0;
      color: var(--text);
      cursor: pointer;
      transition: background 0.2s;
    }
    .pill:hover,
    .pill[aria-expanded='true'] {
      background: var(--hover);
    }
    .pill svg {
      color: var(--muted);
    }
    .pill-label {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
      min-width: 0;
    }
    .pill-label span {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--faint);
      font-weight: 600;
    }
    :host-context([dir='rtl']) .pill-label span {
      letter-spacing: 0;
    }
    .pill-label b {
      font-size: 14px;
      font-weight: 600;
      white-space: nowrap;
      color: var(--text);
    }
    .divider {
      width: 1px;
      height: 28px;
      background: var(--line-strong);
      flex-shrink: 0;
    }
    .filters-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      height: 52px;
      padding: 0 20px;
      border-radius: 16px;
      background: var(--accent);
      color: var(--on-accent);
      font-weight: 700;
      font-size: 14px;
      border: 0;
      cursor: pointer;
      white-space: nowrap;
      box-shadow:
        0 0 0 1px color-mix(in oklab, var(--accent) 60%, transparent),
        0 10px 30px color-mix(in oklab, var(--accent) 35%, transparent);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .filters-btn:hover {
      transform: translateY(-1px);
      box-shadow:
        0 0 0 1px var(--accent),
        0 14px 40px color-mix(in oklab, var(--accent) 50%, transparent);
    }
    .filters-btn .badge {
      min-width: 20px;
      height: 20px;
      border-radius: 999px;
      background: var(--on-accent);
      color: var(--accent);
      font-size: 12px;
      display: none;
      place-items: center;
      padding: 0 5px;
    }
    .filters-btn .badge.show {
      display: grid;
    }
    .pop {
      position: absolute;
      top: calc(100% + 14px);
      inset-inline-start: 0;
      width: min(320px, calc(100vw - 48px));
      padding: 18px;
      border-radius: 18px;
      background: var(--surface);
      border: 1px solid var(--line-strong);
      box-shadow: 0 30px 70px rgba(0, 0, 0, 0.5);
      display: none;
      flex-direction: column;
      gap: 14px;
      z-index: 50;
    }
    .pop.open {
      display: flex;
    }
    .pop.sort-pop {
      inset-inline-start: auto;
      inset-inline-end: 0;
      width: min(260px, calc(100vw - 48px));
      padding: 8px;
      gap: 2px;
    }
    .sort-opt {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      padding: 10px 12px;
      border-radius: 12px;
      border: 0;
      background: transparent;
      color: var(--text);
      font-size: 14px;
      font-weight: 500;
      text-align: start;
      cursor: pointer;
      transition: background 0.15s;
    }
    .sort-opt:hover {
      background: var(--hover);
    }
    .sort-opt[aria-selected='true'] {
      background: color-mix(in oklab, var(--accent) 12%, transparent);
      font-weight: 600;
    }
    .sort-check {
      color: var(--accent);
      flex-shrink: 0;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .field label,
    .field-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
    }
    .select,
    .input {
      height: 44px;
      padding: 0 14px;
      border-radius: 12px;
      background: var(--hover);
      border: 1px solid var(--line);
      color: var(--text);
      outline: none;
      width: 100%;
    }
    .select:focus,
    .input:focus {
      border-color: var(--accent);
    }
    .select:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .select option {
      background: var(--surface);
      color: var(--text);
    }
    .row {
      display: flex;
      gap: 10px;
    }
    .row > * {
      flex: 1;
    }

    @media (max-width: 1180px) {
      .command {
        flex-wrap: wrap;
      }
      .search {
        flex-basis: 100%;
      }
      .controls-group {
        flex: 1;
        justify-content: flex-end;
      }
      .divider:not(.inner-divider) {
        display: none;
      }
    }
    @media (max-width: 720px) {
      .seg {
        flex: 1 1 100%;
      }
      .seg button {
        flex: 1;
      }
      .controls-group {
        flex: 1 1 100%;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .inner-divider {
        display: none;
      }
      .pill-wrap,
      .filters-btn {
        width: 100%;
      }
      .pill {
        width: 100%;
        padding: 0 10px;
      }
      .pill-label b {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pop,
      .pop.sort-pop {
        inset-inline-start: 0;
        inset-inline-end: auto;
        width: min(300px, calc(100vw - 48px));
      }
      .pill-wrap:nth-of-type(2) .pop {
        inset-inline-start: auto;
        inset-inline-end: 0;
      }
    }
  `,
})
export class ExploreCommandBarComponent {
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly language = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly query = input<string>('');
  readonly purpose = input<ExplorePurpose>('rent');
  readonly governorate = input<string>('');
  readonly district = input<string>('');
  readonly governorates = input<readonly string[]>([]);
  readonly districtsByGovernorate = input<Readonly<Record<string, readonly string[]>>>({});
  readonly currency = input<ExploreCurrencyFilter>('any');
  readonly minPrice = input<string>('');
  readonly maxPrice = input<string>('');
  readonly sort = input<ExploreSortOption>('new');
  readonly activeFilterCount = input<number>(0);

  readonly queryChange = output<string>();
  readonly purposeChange = output<ExplorePurpose>();
  readonly governorateChange = output<string>();
  readonly districtChange = output<string>();
  readonly currencyChange = output<ExploreCurrencyFilter>();
  readonly minPriceChange = output<string>();
  readonly maxPriceChange = output<string>();
  readonly sortChange = output<ExploreSortOption>();
  readonly openFilters = output<void>();

  protected readonly openPopover = signal<OpenPopover>(null);
  private readonly searchSubject = new Subject<string>();

  private readonly sortTrigger = viewChild<ElementRef<HTMLButtonElement>>('sortTrigger');
  private readonly sortOptionBtns = viewChildren<ElementRef<HTMLButtonElement>>('sortOptionBtn');

  protected readonly sortChoices = SORT_CHOICES;

  protected readonly SearchIcon = LucideSearch;
  protected readonly MapPinIcon = LucideMapPin;
  protected readonly BanknoteIcon = LucideBanknote;
  protected readonly ArrowUpDownIcon = LucideArrowUpDown;
  protected readonly CheckIcon = LucideCheck;
  protected readonly SlidersHorizontalIcon = LucideSlidersHorizontal;

  protected readonly currentSortLabelKey = computed(() => {
    const found = SORT_CHOICES.find((c) => c.value === this.sort());
    return found ? found.labelKey : 'EXPLORE.SORT_NEWEST';
  });

  protected readonly availableDistricts = computed(() => {
    const gov = this.governorate();
    if (!gov) {
      return [];
    }
    return this.districtsByGovernorate()[gov] ?? [];
  });

  protected readonly formattedPriceRange = computed(() => {
    const locale = this.language.currentLang() === 'ar' ? 'ar-EG' : 'en-US';
    const nf = new Intl.NumberFormat(locale);
    const curPrefix = this.currency() === 'any' ? '' : `${this.currency()} `;
    const minText = this.minPrice() ? nf.format(Number(this.minPrice())) : nf.format(0);
    const maxText = this.maxPrice() ? nf.format(Number(this.maxPrice())) : '∞';
    return `${curPrefix}${minText} – ${maxText}`;
  });

  constructor() {
    this.searchSubject
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.queryChange.emit(value));
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.openPopover() && !this.elementRef.nativeElement.contains(event.target as Node)) {
      this.openPopover.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    const wasSort = this.openPopover() === 'sort';
    if (this.openPopover()) {
      this.openPopover.set(null);
      if (wasSort) {
        queueMicrotask(() => this.sortTrigger()?.nativeElement.focus());
      }
    }
  }

  protected togglePopover(target: 'loc' | 'price' | 'sort', event: MouseEvent): void {
    event.stopPropagation();
    const opening = this.openPopover() !== target;
    this.openPopover.set(opening ? target : null);
    if (opening && target === 'sort') {
      queueMicrotask(() => this.focusSelectedSortOption());
    }
  }

  protected onSortTriggerKeyDown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.openPopover.set('sort');
      queueMicrotask(() => this.focusSelectedSortOption());
    }
  }

  protected onSortListKeyDown(event: KeyboardEvent): void {
    const buttons = this.sortOptionBtns().map((ref) => ref.nativeElement);
    if (buttons.length === 0) {
      return;
    }
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      buttons[(idx + 1 + buttons.length) % buttons.length].focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      buttons[(idx - 1 + buttons.length) % buttons.length].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      buttons[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      buttons[buttons.length - 1].focus();
    }
  }

  protected selectSort(value: ExploreSortOption): void {
    this.sortChange.emit(value);
    this.openPopover.set(null);
    queueMicrotask(() => this.sortTrigger()?.nativeElement.focus());
  }

  private focusSelectedSortOption(): void {
    const buttons = this.sortOptionBtns().map((ref) => ref.nativeElement);
    const idx = SORT_CHOICES.findIndex((c) => c.value === this.sort());
    const target = buttons[idx >= 0 ? idx : 0];
    target?.focus();
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchSubject.next(value);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.openPopover.set(null);
  }

  protected onGovernorateChange(event: Event): void {
    const gov = (event.target as HTMLSelectElement).value;
    this.governorateChange.emit(gov);
  }

  protected onDistrictChange(event: Event): void {
    const dist = (event.target as HTMLSelectElement).value;
    this.districtChange.emit(dist);
  }

  protected onNumericInput(which: 'min' | 'max', event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const sanitized = inputEl.value.replace(/\D/g, '');
    if (inputEl.value !== sanitized) {
      inputEl.value = sanitized;
    }
    if (which === 'min') {
      this.minPriceChange.emit(sanitized);
    } else {
      this.maxPriceChange.emit(sanitized);
    }
  }

  protected onOpenFilters(event: MouseEvent): void {
    event.stopPropagation();
    this.openPopover.set(null);
    this.openFilters.emit();
  }
}
