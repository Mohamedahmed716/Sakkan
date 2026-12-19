import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideBedSingle,
  LucideBriefcase,
  LucideBuilding,
  LucideDynamicIcon,
  LucideHouse,
  LucideIconInput,
  LucideLayers,
  LucideWarehouse,
  LucideX,
} from '@lucide/angular';
import { LanguageService } from '../../../../core/services/language.service';
import {
  EXPLORE_AMENITY_KEYS,
  EXPLORE_BEDROOM_OPTIONS,
  EXPLORE_PROPERTY_TYPES,
  ExploreAmenityKey,
  ExplorePropertyType,
} from '../../models/explore-property.model';

const TYPE_ICONS: Readonly<Record<ExplorePropertyType, LucideIconInput>> = {
  Apartment: LucideBuilding,
  Villa: LucideHouse,
  Duplex: LucideLayers,
  Studio: LucideBedSingle,
  Townhouse: LucideWarehouse,
  Office: LucideBriefcase,
};

@Component({
  selector: 'app-explore-filters-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LucideDynamicIcon],
  template: `
    <div
      class="scrim"
      [class.open]="isOpen()"
      data-testid="filters-scrim"
      (click)="closed.emit()"
    ></div>

    <aside
      #drawerEl
      class="drawer"
      [class.open]="isOpen()"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exploreDrawerTitle"
      [attr.aria-hidden]="!isOpen()"
      data-testid="filters-drawer"
      (keydown)="onKeyDown($event)"
    >
      <div class="drawer-head">
        <h3 id="exploreDrawerTitle">{{ 'EXPLORE.ALL_FILTERS' | transloco }}</h3>
        <button
          #closeBtn
          type="button"
          class="icon-btn"
          [attr.aria-label]="'EXPLORE.CLOSE_FILTERS' | transloco"
          data-testid="close-filters-btn"
          (click)="closed.emit()"
        >
          <svg [lucideIcon]="XIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
        </button>
      </div>

      <div class="drawer-body">
        <div class="group">
          <span class="group-title">{{ 'EXPLORE.PROP_TYPE' | transloco }}</span>
          <div class="opt-grid" data-testid="drawer-type-options">
            @for (type of propertyTypes; track type) {
              <button
                type="button"
                class="opt"
                [attr.aria-pressed]="isTypeSelected(type)"
                [attr.data-testid]="'drawer-type-' + type"
                (click)="typeToggled.emit(type)"
              >
                <svg [lucideIcon]="iconFor(type)" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                <span>{{ 'EXPLORE.TYPES.' + type | transloco }}</span>
              </button>
            }
          </div>
        </div>

        <div class="group">
          <span class="group-title">{{ 'EXPLORE.MIN_BEDS' | transloco }}</span>
          <div class="opt-grid" data-testid="drawer-bed-options">
            @for (beds of bedroomOptions; track beds) {
              <button
                type="button"
                class="opt"
                [attr.aria-pressed]="minBedrooms() === beds"
                [attr.data-testid]="'drawer-beds-' + beds"
                (click)="minBedroomsChange.emit(beds)"
              >
                @if (beds === 0) {
                  {{ 'EXPLORE.ANY_BEDS' | transloco }}
                } @else {
                  {{ formatNum(beds) }}+
                }
              </button>
            }
          </div>
        </div>

        <div class="group">
          <span class="group-title">{{ 'EXPLORE.AMENITIES' | transloco }}</span>
          <div class="amen" data-testid="drawer-amenity-options">
            @for (amen of amenityKeys; track amen) {
              <label [attr.data-testid]="'drawer-amen-' + amen">
                <input
                  type="checkbox"
                  [checked]="isAmenitySelected(amen)"
                  (change)="amenityToggled.emit(amen)"
                />
                <span>{{ 'EXPLORE.AMEN.' + amen | transloco }}</span>
              </label>
            }
          </div>
        </div>
      </div>

      <div class="drawer-foot">
        <button
          type="button"
          class="link-btn"
          data-testid="drawer-clear-all"
          (click)="cleared.emit()"
        >
          {{ 'EXPLORE.CLEAR_ALL' | transloco }}
        </button>
        <button
          type="button"
          class="btn-primary"
          data-testid="drawer-apply-btn"
          (click)="closed.emit()"
        >
          {{ 'EXPLORE.SHOW_HOMES' | transloco: { count: formatNum(matchingCount()) } }}
        </button>
      </div>
    </aside>
  `,
  styles: `
    .scrim {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(2, 4, 10, 0.6);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.25s;
    }
    .scrim.open {
      opacity: 1;
      pointer-events: auto;
    }
    .drawer {
      position: fixed;
      top: 12px;
      bottom: 12px;
      inset-inline-end: 12px;
      z-index: 61;
      width: min(440px, calc(100vw - 24px));
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--line-strong);
      border-radius: 24px;
      box-shadow: 0 40px 100px rgba(0, 0, 0, 0.6);
      transform: translateX(calc(100% + 24px));
      transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1);
      visibility: hidden;
    }
    :host-context([dir='rtl']) .drawer {
      transform: translateX(calc(-100% - 24px));
    }
    .drawer.open {
      transform: none !important;
      visibility: visible;
    }
    .drawer-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 22px 24px;
      border-bottom: 1px solid var(--line);
    }
    .drawer-head h3 {
      font-family: var(--display);
      font-size: 20px;
      font-weight: 700;
      color: var(--text);
    }
    .icon-btn {
      width: 40px;
      height: 40px;
      border-radius: 999px;
      display: grid;
      place-items: center;
      color: var(--muted);
      background: transparent;
      border: 1px solid transparent;
      cursor: pointer;
      transition: background 0.2s, color 0.2s;
    }
    .icon-btn:hover {
      background: var(--hover);
      color: var(--text);
    }
    .drawer-body {
      flex: 1;
      overflow-y: auto;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 28px;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .group-title {
      font-family: var(--display);
      font-weight: 700;
      font-size: 15px;
      color: var(--text);
    }
    .opt-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .opt {
      height: 40px;
      padding: 0 16px;
      border-radius: 12px;
      border: 1px solid var(--line-strong);
      font-size: 14px;
      font-weight: 500;
      color: var(--muted);
      background: transparent;
      cursor: pointer;
      transition: color 0.15s, border-color 0.15s, background 0.15s;
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .opt:hover {
      color: var(--text);
    }
    .opt[aria-pressed='true'] {
      color: var(--text);
      border-color: var(--accent);
      background: color-mix(in oklab, var(--accent) 14%, transparent);
    }
    .amen {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .amen label {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 46px;
      padding: 0 14px;
      border-radius: 12px;
      border: 1px solid var(--line);
      font-size: 14px;
      color: var(--text);
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    .amen label:has(input:checked) {
      border-color: var(--accent);
      background: color-mix(in oklab, var(--accent) 10%, transparent);
    }
    .amen input {
      accent-color: var(--accent);
      width: 16px;
      height: 16px;
    }
    .drawer-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 18px 24px;
      border-top: 1px solid var(--line);
    }
    .link-btn {
      font-weight: 600;
      font-size: 14px;
      text-decoration: underline;
      text-underline-offset: 4px;
      color: var(--muted);
      background: transparent;
      border: 0;
      cursor: pointer;
    }
    .link-btn:hover {
      color: var(--text);
    }
    .btn-primary {
      height: 46px;
      padding: 0 24px;
      border-radius: 14px;
      border: 0;
      background: var(--accent);
      color: var(--on-accent);
      font-weight: 700;
      font-size: 14px;
      cursor: pointer;
      box-shadow: 0 8px 24px color-mix(in oklab, var(--accent) 30%, transparent);
      transition: box-shadow 0.2s, transform 0.2s;
    }
    .btn-primary:hover {
      box-shadow: 0 10px 32px color-mix(in oklab, var(--accent) 55%, transparent);
      transform: translateY(-1px);
    }
  `,
})
export class ExploreFiltersDrawerComponent {
  private readonly language = inject(LanguageService);

  readonly isOpen = input<boolean>(false);
  readonly selectedTypes = input<readonly ExplorePropertyType[]>([]);
  readonly minBedrooms = input<number>(0);
  readonly selectedAmenities = input<readonly ExploreAmenityKey[]>([]);
  readonly matchingCount = input<number>(0);

  readonly typeToggled = output<ExplorePropertyType>();
  readonly minBedroomsChange = output<number>();
  readonly amenityToggled = output<ExploreAmenityKey>();
  readonly cleared = output<void>();
  readonly closed = output<void>();

  private readonly drawerEl = viewChild<ElementRef<HTMLElement>>('drawerEl');
  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');
  private previouslyFocused: HTMLElement | null = null;

  protected readonly propertyTypes = EXPLORE_PROPERTY_TYPES;
  protected readonly bedroomOptions = EXPLORE_BEDROOM_OPTIONS;
  protected readonly amenityKeys = EXPLORE_AMENITY_KEYS;
  protected readonly XIcon = LucideX;

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (open) {
        this.previouslyFocused =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        queueMicrotask(() => this.closeBtn()?.nativeElement.focus());
      } else if (this.previouslyFocused) {
        const target = this.previouslyFocused;
        this.previouslyFocused = null;
        queueMicrotask(() => target.focus());
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen()) {
      this.closed.emit();
    }
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (!this.isOpen() || event.key !== 'Tab') {
      return;
    }
    const container = this.drawerEl()?.nativeElement;
    if (!container) {
      return;
    }
    const focusables = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) {
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  protected isTypeSelected(type: ExplorePropertyType): boolean {
    return this.selectedTypes().includes(type);
  }

  protected isAmenitySelected(amen: ExploreAmenityKey): boolean {
    return this.selectedAmenities().includes(amen);
  }

  protected iconFor(type: ExplorePropertyType): LucideIconInput {
    return TYPE_ICONS[type];
  }

  protected formatNum(value: number): string {
    const locale = this.language.currentLang() === 'ar' ? 'ar-EG' : 'en-US';
    return new Intl.NumberFormat(locale).format(value);
  }
}
