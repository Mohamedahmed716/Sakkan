import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LucideDynamicIcon, LucideX } from '@lucide/angular';
import { FavoritesService } from '../../core/services/favorites.service';
import { LanguageService } from '../../core/services/language.service';
import { ExploreCategoryChipsComponent } from './components/explore-category-chips/explore-category-chips.component';
import { ExploreCommandBarComponent } from './components/explore-command-bar/explore-command-bar.component';
import { ExploreEmptyStateComponent } from './components/explore-empty-state/explore-empty-state.component';
import { ExploreFiltersDrawerComponent } from './components/explore-filters-drawer/explore-filters-drawer.component';
import { ExploreHeroComponent } from './components/explore-hero/explore-hero.component';
import { ExplorePaginationComponent } from './components/explore-pagination/explore-pagination.component';
import { ExplorePropertyCardComponent } from './components/explore-property-card/explore-property-card.component';
import { DEFAULT_GOVERNORATE_DISTRICTS } from './models/explore-properties.mock';
import {
  ExploreAmenityKey,
  ExploreCategory,
  ExploreCurrencyFilter,
  ExploreFilterState,
  ExploreProperty,
  ExplorePropertyType,
  ExplorePurpose,
  ExploreSortOption,
  createDefaultExploreFilters,
} from './models/explore-property.model';
import {
  AmenityDto,
  LocationNode,
  PropertyFilterCriteria,
  PropertySummaryDto,
  PropertyTypeDto,
} from './models/property-browse.model';
import { ExploreFilterService } from './services/explore-filter.service';
import { PropertyBrowseService } from './services/property-browse.service';

export interface ActiveFilterChip {
  id: string;
  label: string;
  remove: () => void;
}

@Component({
  selector: 'app-listings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslocoPipe,
    LucideDynamicIcon,
    ExploreHeroComponent,
    ExploreCommandBarComponent,
    ExploreCategoryChipsComponent,
    ExplorePropertyCardComponent,
    ExploreEmptyStateComponent,
    ExplorePaginationComponent,
    ExploreFiltersDrawerComponent,
  ],
  templateUrl: './listings-page.component.html',
  styleUrl: './listings-page.component.css',
})
export class ListingsPageComponent implements OnInit {
  private readonly browseService = inject(PropertyBrowseService);
  private readonly filterService = inject(ExploreFilterService);
  private readonly favoritesService = inject(FavoritesService);
  private readonly languageService = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly XIcon = LucideX;
  protected readonly skeletonItems = [0, 1, 2, 3, 4, 5];

  readonly rawProperties = signal<PropertySummaryDto[]>([]);
  readonly locations = signal<LocationNode[]>([]);
  readonly propertyTypes = signal<PropertyTypeDto[]>([]);
  readonly amenities = signal<AmenityDto[]>([]);

  readonly isLoading = signal<boolean>(true);
  readonly hasError = signal<boolean>(false);
  readonly drawerOpen = signal<boolean>(false);

  readonly page = signal<number>(0);
  readonly size = signal<number>(12);
  readonly totalPages = signal<number>(1);
  readonly totalElements = signal<number>(0);

  readonly filterState = signal<ExploreFilterState>(createDefaultExploreFilters());

  readonly favoriteIds = this.favoritesService.favoriteIds;

  readonly governorateList = computed<readonly string[]>(() => {
    const govs = this.locations()
      .filter((l) => l.type === 'GOVERNORATE')
      .map((l) => l.nameEn);
    if (govs.length > 0) {
      return govs;
    }
    return Object.keys(DEFAULT_GOVERNORATE_DISTRICTS);
  });

  readonly districtsByGovernorate = computed<Readonly<Record<string, readonly string[]>>>(() => {
    const all = this.locations();
    const govs = all.filter((l) => l.type === 'GOVERNORATE');
    if (govs.length === 0) {
      return DEFAULT_GOVERNORATE_DISTRICTS;
    }
    const map: Record<string, string[]> = {};
    for (const gov of govs) {
      const cities = all.filter((l) => l.parentId === gov.id);
      const cityIds = new Set(cities.map((c) => c.id));
      const districts = all.filter((l) => l.parentId != null && cityIds.has(l.parentId));
      const names = new Set<string>();
      for (const c of cities) {
        names.add(c.nameEn);
      }
      for (const d of districts) {
        names.add(d.nameEn);
      }
      map[gov.nameEn] = [...names];
    }
    return map;
  });

  readonly mappedProperties = computed<ExploreProperty[]>(() => {
    const locs = this.locations();
    const types = this.propertyTypes();
    const amens = this.amenities();
    return this.rawProperties().map((dto) =>
      this.filterService.mapApiProperty(dto, locs, types, amens),
    );
  });

  readonly visibleProperties = computed<ExploreProperty[]>(() =>
    this.filterService.filterAndSort(
      this.mappedProperties(),
      this.filterState(),
      this.favoriteIds(),
    ),
  );

  readonly activeDrawerCount = computed(() =>
    this.filterService.activeDrawerFilterCount(this.filterState()),
  );

  readonly isEmpty = computed(() => !this.isLoading() && !this.hasError() && this.visibleProperties().length === 0);

  readonly activeChips = computed<ActiveFilterChip[]>(() => {
    const state = this.filterState();
    const chips: ActiveFilterChip[] = [];
    // Re-read currentLang so chip labels re-translate when toggling EN/AR
    const lang = this.languageService.currentLang();
    const nf = new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US');

    for (const type of state.types) {
      chips.push({
        id: `type-${type}`,
        label: this.transloco.translate(`EXPLORE.TYPES.${type}`),
        remove: () => this.toggleDrawerType(type),
      });
    }
    if (state.minBedrooms > 0) {
      const bedsLabel = this.transloco.translate('EXPLORE.BEDS');
      chips.push({
        id: `beds-${state.minBedrooms}`,
        label: `${nf.format(state.minBedrooms)}+ ${bedsLabel}`,
        remove: () => this.setMinBedrooms(0),
      });
    }
    for (const amen of state.amenities) {
      chips.push({
        id: `amen-${amen}`,
        label: this.transloco.translate(`EXPLORE.AMEN.${amen}`),
        remove: () => this.toggleDrawerAmenity(amen),
      });
    }
    return chips;
  });

  readonly resultsTitleKey = computed(() => {
    const s = this.filterState();
    if (s.savedOnly) {
      return 'EXPLORE.SAVED_HOMES';
    }
    return s.purpose === 'rent' ? 'EXPLORE.HOMES_RENT' : 'EXPLORE.HOMES_SALE';
  });

  readonly formattedVisibleCount = computed(() => {
    const locale = this.languageService.currentLang() === 'ar' ? 'ar-EG' : 'en-US';
    return new Intl.NumberFormat(locale).format(this.visibleProperties().length);
  });

  ngOnInit(): void {
    this.loadMetadata();

    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const purposeParam = String(params['purpose'] ?? '').toLowerCase();
      const savedOnly = params['saved'] === 'true';
      const pageNum = params['page'] ? Math.max(0, Number(params['page'])) : 0;

      this.page.set(Number.isFinite(pageNum) ? pageNum : 0);
      this.filterState.update((prev) => ({
        ...prev,
        purpose: purposeParam === 'sale' ? 'sale' : purposeParam === 'rent' ? 'rent' : prev.purpose,
        query: typeof params['q'] === 'string' ? params['q'] : prev.query,
        savedOnly,
      }));
      this.fetchProperties();
    });
  }

  loadMetadata(): void {
    this.browseService.getLocations().subscribe({
      next: (locs) => this.locations.set(locs),
      error: () => undefined,
    });
    this.browseService.getPropertyTypes().subscribe({
      next: (types) => this.propertyTypes.set(types),
      error: () => undefined,
    });
    this.browseService.getAmenities().subscribe({
      next: (amens) => this.amenities.set(amens),
      error: () => undefined,
    });
  }

  fetchProperties(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    const criteria = this.buildApiCriteria();
    this.browseService.getProperties(criteria).subscribe({
      next: (res) => {
        this.rawProperties.set(res.content ?? []);
        this.totalPages.set(Math.max(1, res.totalPages ?? 1));
        this.totalElements.set(res.totalElements ?? 0);
        this.isLoading.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
      },
    });
  }

  protected onQueryChange(query: string): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, query }));
    this.fetchProperties();
  }

  protected onPurposeChange(purpose: ExplorePurpose): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, purpose, savedOnly: false }));
    this.syncQueryParams({ purpose, saved: null, page: null });
    this.fetchProperties();
  }

  protected onGovernorateChange(governorate: string): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, governorate, district: '' }));
    this.fetchProperties();
  }

  protected onDistrictChange(district: string): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, district }));
    this.fetchProperties();
  }

  protected onCurrencyChange(currency: ExploreCurrencyFilter): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, currency }));
    this.fetchProperties();
  }

  protected onMinPriceChange(minPrice: string): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, minPrice }));
    this.fetchProperties();
  }

  protected onMaxPriceChange(maxPrice: string): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, maxPrice }));
    this.fetchProperties();
  }

  protected onCategorySelected(category: ExploreCategory): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, category }));
    this.fetchProperties();
  }

  protected onSortChange(event: Event): void {
    const sort = (event.target as HTMLSelectElement).value as ExploreSortOption;
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, sort }));
    this.fetchProperties();
  }

  protected toggleDrawerType(type: ExplorePropertyType): void {
    this.page.set(0);
    this.filterState.update((s) => {
      const exists = s.types.includes(type);
      const types = exists ? s.types.filter((t) => t !== type) : [...s.types, type];
      return { ...s, types };
    });
    this.fetchProperties();
  }

  protected setMinBedrooms(minBedrooms: number): void {
    this.page.set(0);
    this.filterState.update((s) => ({ ...s, minBedrooms }));
    this.fetchProperties();
  }

  protected toggleDrawerAmenity(amen: ExploreAmenityKey): void {
    this.page.set(0);
    this.filterState.update((s) => {
      const exists = s.amenities.includes(amen);
      const amenities = exists ? s.amenities.filter((a) => a !== amen) : [...s.amenities, amen];
      return { ...s, amenities };
    });
    this.fetchProperties();
  }

  protected clearDrawerFilters(): void {
    this.page.set(0);
    this.filterState.update((s) => ({
      ...s,
      types: [],
      minBedrooms: 0,
      amenities: [],
    }));
    this.fetchProperties();
  }

  protected resetAllFilters(): void {
    this.page.set(0);
    const currentPurpose = this.filterState().purpose;
    this.filterState.set({
      ...createDefaultExploreFilters(),
      purpose: currentPurpose,
    });
    this.syncQueryParams({ saved: null, q: null, page: null });
    this.fetchProperties();
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.syncQueryParams({ page: nextPage > 0 ? nextPage : null });
    this.fetchProperties();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected toggleFavorite(propertyId: number): void {
    this.favoritesService.toggle(propertyId);
  }

  protected isFavorite(propertyId: number): boolean {
    return this.favoriteIds().has(propertyId);
  }

  private buildApiCriteria(): PropertyFilterCriteria {
    const s = this.filterState();
    const locationId = this.resolveLocationId(s.governorate, s.district);
    const singleType =
      s.types.length === 1 ? s.types[0] : s.types.length === 0 && s.category !== 'all' ? s.category : null;
    const propertyTypeId = singleType ? this.resolvePropertyTypeId(singleType) : null;
    const amenityIds = this.resolveAmenityIds(s.amenities);

    let sortParam = 'createdAt,desc';
    if (s.sort === 'low' && s.currency !== 'any') sortParam = 'price,asc';
    else if (s.sort === 'high' && s.currency !== 'any') sortParam = 'price,desc';
    else if (s.sort === 'area') sortParam = 'areaSqm,desc';

    return {
      purpose: s.savedOnly ? null : s.purpose === 'sale' ? 'SALE' : 'RENT',
      locationId,
      propertyTypeId,
      minBedrooms: s.minBedrooms > 0 ? s.minBedrooms : null,
      currency: s.currency === 'any' ? null : s.currency,
      minPrice: s.minPrice && s.currency !== 'any' ? Number(s.minPrice) : null,
      maxPrice: s.maxPrice && s.currency !== 'any' ? Number(s.maxPrice) : null,
      amenityIds: amenityIds.length > 0 ? amenityIds : null,
      q: s.query.trim() || null,
      page: this.page(),
      size: this.size(),
      sort: sortParam,
    };
  }

  private resolveLocationId(gov: string, dist: string): number | null {
    const all = this.locations();
    if (dist) {
      const match = all.find((l) => l.nameEn.toLowerCase() === dist.toLowerCase());
      if (match) return match.id;
    }
    if (gov) {
      const match = all.find(
        (l) => l.type === 'GOVERNORATE' && l.nameEn.toLowerCase() === gov.toLowerCase(),
      );
      if (match) return match.id;
    }
    return null;
  }

  private resolvePropertyTypeId(type: ExplorePropertyType): number | null {
    const match = this.propertyTypes().find((t) =>
      (t.nameEn || t.code).toLowerCase().includes(type.toLowerCase()),
    );
    return match ? match.id : null;
  }

  private resolveAmenityIds(keys: readonly ExploreAmenityKey[]): number[] {
    const all = this.amenities();
    const ids: number[] = [];
    for (const key of keys) {
      const match = all.find((a) => {
        const n = a.nameEn.toLowerCase();
        if (key === 'ac') return n.includes('air') || n.includes('ac');
        if (key === 'pool') return n.includes('pool');
        return n.includes(key);
      });
      if (match) ids.push(match.id);
    }
    return ids;
  }

  private syncQueryParams(params: Record<string, string | number | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
