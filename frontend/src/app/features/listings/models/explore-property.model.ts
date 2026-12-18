export type ExplorePurpose = 'rent' | 'sale';

export type ExplorePropertyType =
  | 'Apartment'
  | 'Villa'
  | 'Duplex'
  | 'Studio'
  | 'Townhouse'
  | 'Office';

export type ExploreCategory = 'all' | ExplorePropertyType;

export type ExploreCurrencyFilter = 'any' | 'EGP' | 'USD';

export type ExploreSortOption = 'new' | 'low' | 'high' | 'area';

export type ExploreAmenityKey =
  | 'ac'
  | 'balcony'
  | 'elevator'
  | 'parking'
  | 'security'
  | 'pool'
  | 'garden'
  | 'furnished';

/** Named FX conversion rate used when sorting mixed USD/EGP prices client-side. */
export const USD_TO_EGP_RATE = 48;

export const EXPLORE_CATEGORIES: readonly ExploreCategory[] = [
  'all',
  'Apartment',
  'Villa',
  'Duplex',
  'Studio',
  'Townhouse',
  'Office',
];

export const EXPLORE_PROPERTY_TYPES: readonly ExplorePropertyType[] = [
  'Apartment',
  'Villa',
  'Duplex',
  'Studio',
  'Townhouse',
  'Office',
];

export const EXPLORE_AMENITY_KEYS: readonly ExploreAmenityKey[] = [
  'ac',
  'balcony',
  'elevator',
  'parking',
  'security',
  'pool',
  'garden',
  'furnished',
];

export const EXPLORE_BEDROOM_OPTIONS: readonly number[] = [0, 1, 2, 3, 4, 5];

export interface ExploreProperty {
  id: number;
  imageUrl: string | null;
  purpose: ExplorePurpose;
  type: ExplorePropertyType;
  featured: boolean;
  verified: boolean;
  price: number;
  currency: 'EGP' | 'USD';
  governorate: string;
  district: string;
  titleEn: string;
  titleAr: string;
  locationEn: string;
  locationAr: string;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  amenities: readonly ExploreAmenityKey[];
  createdAt?: string;
}

export interface ExploreFilterState {
  purpose: ExplorePurpose;
  category: ExploreCategory;
  types: readonly ExplorePropertyType[];
  minBedrooms: number;
  amenities: readonly ExploreAmenityKey[];
  query: string;
  governorate: string;
  district: string;
  currency: ExploreCurrencyFilter;
  minPrice: string;
  maxPrice: string;
  sort: ExploreSortOption;
  savedOnly: boolean;
}

export function createDefaultExploreFilters(): ExploreFilterState {
  return {
    purpose: 'rent',
    category: 'all',
    types: [],
    minBedrooms: 0,
    amenities: [],
    query: '',
    governorate: '',
    district: '',
    currency: 'any',
    minPrice: '',
    maxPrice: '',
    sort: 'new',
    savedOnly: false,
  };
}
