import { BudgetCurrency, LifestyleTag, RoommateProfileResponse } from './roommate.model';

export type SuggestionScope = 'city' | 'all';

export interface RoommateScoreBreakdown {
  totalScore: number;
  cityScore: number;
  cityMax: number;
  budgetScore: number;
  budgetMax: number;
  moveInScore: number;
  moveInMax: number;
  lifestyleScore: number;
  lifestyleMax: number;
  conflictPenalty: number;
  differentCityCapApplied: boolean;
  differentCityCap: number;
}

export interface RoommateSuggestionResponse {
  profileId: number;
  tenantId: number;
  displayName: string;
  cityId: number;
  cityName: string | null;
  budgetMin: number;
  budgetMax: number;
  budgetCurrency: BudgetCurrency;
  moveInDate: string;
  lifestyleTags: LifestyleTag[];
  bio: string | null;
  updatedAt: string;
  score: RoommateScoreBreakdown;
}

export interface RoommateSuggestionPageResponse {
  content: RoommateSuggestionResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface RoommateSuggestionQuery {
  page?: number;
  size?: number;
  scope?: SuggestionScope;
  minScore?: number;
}

export interface UpdateRoommateActiveRequest {
  active: boolean;
}

export type { RoommateProfileResponse };
