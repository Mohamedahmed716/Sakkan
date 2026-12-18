import { TestBed } from '@angular/core/testing';
import { EXPLORE_MOCK_PROPERTIES } from '../models/explore-properties.mock';
import {
  USD_TO_EGP_RATE,
  createDefaultExploreFilters,
} from '../models/explore-property.model';
import { ExploreFilterService } from './explore-filter.service';

describe('ExploreFilterService', () => {
  let service: ExploreFilterService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ExploreFilterService);
  });

  it('filters by purpose (rent default vs sale)', () => {
    const rentOnly = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, createDefaultExploreFilters());
    expect(rentOnly.length).toBe(5);
    expect(rentOnly.every((p) => p.purpose === 'rent')).toBe(true);

    const saleOnly = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      purpose: 'sale',
    });
    expect(saleOnly.length).toBe(4);
    expect(saleOnly.every((p) => p.purpose === 'sale')).toBe(true);
  });

  it('filters by single and multi-select property types with no category state remaining', () => {
    const defaults = createDefaultExploreFilters();
    expect('category' in defaults).toBe(false);

    const apartments = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...defaults,
      types: ['Apartment'],
    });
    expect(apartments.map((p) => p.id)).toEqual([1, 8]);

    const multi = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...defaults,
      types: ['Studio', 'Office'],
    });
    expect(multi.map((p) => p.id)).toEqual([4, 6]);
  });

  it('filters by minimum bedrooms and AND logic for amenities', () => {
    const min3Beds = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      minBedrooms: 3,
    });
    expect(min3Beds.every((p) => p.bedrooms >= 3)).toBe(true);
    expect(min3Beds.map((p) => p.id)).toEqual([1, 3, 8]);

    const acAndFurnished = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      amenities: ['ac', 'furnished'],
    });
    expect(acAndFurnished.map((p) => p.id)).toEqual([3, 4]);

    const impossibleAmenities = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      amenities: ['pool', 'furnished'],
    });
    expect(impossibleAmenities).toEqual([]);
  });

  it('filters by governorate and dependent district', () => {
    const cairo = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      governorate: 'Cairo',
    });
    expect(cairo.every((p) => p.governorate === 'Cairo')).toBe(true);

    const zamalek = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      governorate: 'Cairo',
      district: 'Zamalek',
    });
    expect(zamalek.map((p) => p.id)).toEqual([3, 8]);
  });

  it('filters by currency and min/max price range', () => {
    const usdOnly = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      currency: 'USD',
    });
    expect(usdOnly.map((p) => p.id)).toEqual([3, 6]);

    const egpRange = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      currency: 'EGP',
      minPrice: '20000',
      maxPrice: '25000',
    });
    expect(egpRange.map((p) => p.id)).toEqual([1, 8]);
  });

  it('searches across English and Arabic titles and locations', () => {
    const enMatch = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      query: 'Arkan',
    });
    expect(enMatch.map((p) => p.id)).toEqual([4]);

    const arMatch = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      query: 'النيل',
    });
    expect(arMatch.map((p) => p.id)).toEqual([3]);
  });

  it('sorts by price low->high, price high->low using USD_TO_EGP_RATE, and largest area', () => {
    expect(USD_TO_EGP_RATE).toBe(48);

    // Rent prices normalized to EGP:
    // #4: 13,500 EGP | #8: 21,000 EGP | #1: 24,000 EGP | #6: 1850*48=88,800 | #3: 2200*48=105,600
    const low = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      sort: 'low',
    });
    expect(low.map((p) => p.id)).toEqual([4, 8, 1, 6, 3]);

    const high = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      sort: 'high',
    });
    expect(high.map((p) => p.id)).toEqual([3, 6, 1, 8, 4]);

    const area = service.filterAndSort(EXPLORE_MOCK_PROPERTIES, {
      ...createDefaultExploreFilters(),
      sort: 'area',
    });
    expect(area.map((p) => p.id)).toEqual([3, 8, 1, 6, 4]);
  });

  it('computes active drawer filter count and handles savedOnly mode', () => {
    expect(
      service.activeDrawerFilterCount({
        types: ['Apartment', 'Villa'],
        minBedrooms: 2,
        amenities: ['ac', 'parking'],
      }),
    ).toBe(5);

    const saved = service.filterAndSort(
      EXPLORE_MOCK_PROPERTIES,
      { ...createDefaultExploreFilters(), savedOnly: true },
      new Set([2, 3]),
    );
    expect(saved.map((p) => p.id)).toEqual([2, 3]);
  });
});
