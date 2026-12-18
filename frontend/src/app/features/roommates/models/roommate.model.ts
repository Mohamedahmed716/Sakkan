export type BudgetCurrency = 'EGP' | 'USD';

export type LifestyleTag =
  | 'NON_SMOKER'
  | 'SMOKER'
  | 'PET_FRIENDLY'
  | 'NO_PETS'
  | 'EARLY_BIRD'
  | 'NIGHT_OWL'
  | 'QUIET'
  | 'SOCIAL'
  | 'TIDY'
  | 'GUESTS_OK'
  | 'STUDIOUS'
  | 'WORK_FROM_HOME';

export const LIFESTYLE_TAGS: readonly LifestyleTag[] = [
  'NON_SMOKER',
  'SMOKER',
  'PET_FRIENDLY',
  'NO_PETS',
  'EARLY_BIRD',
  'NIGHT_OWL',
  'QUIET',
  'SOCIAL',
  'TIDY',
  'GUESTS_OK',
  'STUDIOUS',
  'WORK_FROM_HOME',
] as const;

export const CONTRADICTORY_TAG_MAP: Partial<Record<LifestyleTag, LifestyleTag>> = {
  SMOKER: 'NON_SMOKER',
  NON_SMOKER: 'SMOKER',
  PET_FRIENDLY: 'NO_PETS',
  NO_PETS: 'PET_FRIENDLY',
  EARLY_BIRD: 'NIGHT_OWL',
  NIGHT_OWL: 'EARLY_BIRD',
  QUIET: 'SOCIAL',
  SOCIAL: 'QUIET',
};

export interface LocationOption {
  id: number;
  parentId: number | null;
  type: 'GOVERNORATE' | 'CITY' | 'DISTRICT' | 'COMPOUND';
  name: string;
}

export interface UpsertRoommateProfileRequest {
  cityId: number;
  budgetMin: number;
  budgetMax: number;
  budgetCurrency: BudgetCurrency;
  moveInDate: string;
  lifestyleTags: LifestyleTag[];
  bio: string | null;
}

export interface RoommateProfileResponse {
  id: number;
  tenantId: number;
  cityId: number;
  governorateId: number;
  cityName: string;
  budgetMin: number;
  budgetMax: number;
  budgetCurrency: BudgetCurrency;
  moveInDate: string;
  lifestyleTags: LifestyleTag[];
  bio: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}
