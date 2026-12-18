import { HttpErrorResponse } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localeAr from '@angular/common/locales/ar';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { LanguageService } from '../../../core/services/language.service';
import { RoommateProfileResponse } from '../models/roommate.model';
import {
  RoommateSuggestionPageResponse,
  RoommateSuggestionResponse,
} from '../models/roommate-suggestion.model';
import { RoommateProfileService } from '../services/roommate-profile.service';
import { RoommateSuggestionService } from '../services/roommate-suggestion.service';
import { SuggestedMatchesComponent } from './suggested-matches.component';

registerLocaleData(localeAr);

describe('SuggestedMatchesComponent — Listing, Score Badge, Filters & Pagination (SCRUM-341)', () => {
  let fixture: ComponentFixture<SuggestedMatchesComponent>;
  let router: Router;
  let languageService: LanguageService;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let suggestionServiceSpy: {
    getSuggestions: ReturnType<typeof vi.fn>;
    setActive: ReturnType<typeof vi.fn>;
  };
  let profileServiceSpy: {
    getMyProfile: ReturnType<typeof vi.fn>;
  };

  const myActiveProfile: RoommateProfileResponse = {
    id: 1,
    tenantId: 10,
    cityId: 4,
    governorateId: 1,
    cityName: 'New Cairo',
    budgetMin: 6000,
    budgetMax: 9000,
    budgetCurrency: 'EGP',
    moveInDate: '2027-02-01',
    lifestyleTags: ['NON_SMOKER', 'TIDY'],
    bio: 'Looking for a quiet flatmate',
    active: true,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
  };

  const makeSuggestion = (
    overrides: Partial<RoommateSuggestionResponse> = {},
  ): RoommateSuggestionResponse => ({
    profileId: 42,
    tenantId: 17,
    displayName: 'sara_m',
    cityId: 5,
    cityName: 'Maadi',
    budgetMin: 6000,
    budgetMax: 9000,
    budgetCurrency: 'EGP',
    moveInDate: '2027-02-01',
    lifestyleTags: ['NON_SMOKER', 'TIDY'],
    bio: 'Quiet software engineer looking for a clean apartment.',
    updatedAt: '2026-12-10T14:30:00Z',
    score: {
      totalScore: 88,
      cityScore: 35,
      cityMax: 35,
      budgetScore: 28,
      budgetMax: 30,
      moveInScore: 15,
      moveInMax: 20,
      lifestyleScore: 10,
      lifestyleMax: 15,
      conflictPenalty: 0,
      differentCityCapApplied: false,
      differentCityCap: 30,
    },
    ...overrides,
  });

  const translations = {
    ROOMMATES: {
      STATUS: { ACTIVE: 'Active', PAUSED: 'Paused' },
      TAGS: {
        NON_SMOKER: 'Non-smoker',
        TIDY: 'Tidy',
        QUIET: 'Quiet',
      },
      SUGGESTIONS: {
        TITLE: 'Suggested Matches',
        SUBTITLE: 'Ranked roommate matches based on your profile preferences.',
        SUBNAV_PROFILE: 'My Profile',
        SUBNAV_SUGGESTIONS: 'Suggested Matches',
        SUBNAV_INBOX: 'Messages',
        CONTACT_BTN: 'Message',
        SCOPE_LABEL: 'Search scope',
        SCOPE_CITY: 'Same city',
        SCOPE_ALL: 'All cities',
        MIN_SCORE_LABEL: 'Minimum match score',
        MIN_SCORE_ANY: 'Any score (0+)',
        MIN_SCORE_40: '40+ Fair & above',
        MIN_SCORE_60: '60+ Good & above',
        MIN_SCORE_80: '80+ Excellent only',
        COUNT_SUMMARY: 'Showing {{from}}–{{to}} of {{total}} matches',
        CITY_FALLBACK: 'City #{{id}}',
        MOVE_IN_LABEL: 'Move-in',
        BUDGET_LABEL: 'Monthly budget',
        CAPPED_BADGE: 'Capped',
        SCORE_ARIA: 'Compatibility score {{score}} out of 100, {{tier}}',
        TIERS: {
          EXCELLENT: 'Excellent',
          GOOD: 'Good',
          FAIR: 'Fair',
          LOW: 'Low',
        },
        LOADING: 'Loading suggested matches...',
        LOAD_ERROR: 'Could not load suggested matches.',
        RETRY: 'Retry',
        EMPTY_TITLE: 'No matching roommates found',
        EMPTY_DESCRIPTION: 'Try expanding your search to find more compatible tenants.',
        SEARCH_ALL_CITIES: 'Search all cities',
        RESET_FILTERS: 'Reset filters',
        NO_PROFILE_TITLE: 'Create your roommate profile first',
        NO_PROFILE_DESCRIPTION: 'Set up your city, budget, move-in date, and lifestyle tags to see ranked roommate matches.',
        NO_PROFILE_CTA: 'Create roommate profile',
        PAUSE_PROFILE: 'Pause profile',
        RESUME_PROFILE: 'Resume profile',
        UPDATING_STATUS: 'Updating...',
        PAUSED_BANNER: 'Your roommate profile is paused. You are hidden from other tenants, but you can still browse matches.',
        TOGGLE_ERROR: 'Could not update your profile visibility.',
        DISMISS: 'Dismiss',
        BREAKDOWN: {
          TOGGLE_SHOW: 'Why this score?',
          TOGGLE_HIDE: 'Hide score details',
          CITY: 'City match',
          BUDGET: 'Budget compatibility',
          MOVE_IN: 'Move-in date',
          LIFESTYLE: 'Lifestyle habits',
          CONFLICT_PENALTY: 'Severe lifestyle conflict penalty',
          CONFLICT_PENALTY_ARIA: 'Conflict penalty: minus {{penalty}} points',
          DIFFERENT_CITY_CAP_NOTE: 'Capped at {{cap}} because you are in different cities.',
        },
        PAGINATION: {
          PREVIOUS: 'Previous',
          NEXT: 'Next',
          SUMMARY: 'Page {{page}} of {{totalPages}} ({{total}} total)',
        },
      },
    },
  };

  async function createComponent(
    queryParams: Record<string, string> = {},
    pageResponse: RoommateSuggestionPageResponse = {
      content: [makeSuggestion()],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    },
  ) {
    localStorage.clear();
    queryParamMap$ = new BehaviorSubject(convertToParamMap(queryParams));
    suggestionServiceSpy = {
      getSuggestions: vi.fn().mockReturnValue(of(pageResponse)),
      setActive: vi.fn(),
    };
    profileServiceSpy = {
      getMyProfile: vi.fn().mockReturnValue(of(myActiveProfile)),
    };

    await TestBed.configureTestingModule({
      imports: [
        SuggestedMatchesComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: translations, ar: translations },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        LanguageService,
        { provide: RoommateSuggestionService, useValue: suggestionServiceSpy },
        { provide: RoommateProfileService, useValue: profileServiceSpy },
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParamMap$.asObservable() } },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    languageService = TestBed.inject(LanguageService);
    fixture = TestBed.createComponent(SuggestedMatchesComponent);
    fixture.detectChanges();
  }

  afterEach(() => {
    localStorage.clear();
  });

  it('loads default suggestions and renders cards, tier badges (80/60/40/<40), nullable city fallback, single budget, and capped indicator', async () => {
    const items = [
      makeSuggestion({ profileId: 1, displayName: 'excellent_u', score: { ...makeSuggestion().score, totalScore: 85 } }),
      makeSuggestion({
        profileId: 2,
        displayName: 'good_u',
        cityId: 9,
        cityName: null,
        budgetMin: 7000,
        budgetMax: 7000,
        bio: '   ',
        score: { ...makeSuggestion().score, totalScore: 65 },
      }),
      makeSuggestion({ profileId: 3, displayName: 'fair_u', score: { ...makeSuggestion().score, totalScore: 45 } }),
      makeSuggestion({
        profileId: 4,
        displayName: 'low_u',
        score: { ...makeSuggestion().score, totalScore: 28, differentCityCapApplied: true, differentCityCap: 30 },
      }),
    ];

    await createComponent(
      {},
      { content: items, page: 0, size: 20, totalElements: 4, totalPages: 1 },
    );

    expect(suggestionServiceSpy.getSuggestions).toHaveBeenCalledWith({
      page: 0,
      size: 20,
      scope: 'city',
      minScore: 0,
    });

    const cards = fixture.nativeElement.querySelectorAll('[data-testid="suggestion-card"]');
    expect(cards.length).toBe(4);

    const badges = Array.from(
      fixture.nativeElement.querySelectorAll('[data-testid="suggestion-score-badge"]'),
    ).map((el) => (el as HTMLElement).textContent?.trim());
    expect(badges[0]).toContain('85');
    expect(badges[0]).toContain('Excellent');
    expect(badges[1]).toContain('65');
    expect(badges[1]).toContain('Good');
    expect(badges[2]).toContain('45');
    expect(badges[2]).toContain('Fair');
    expect(badges[3]).toContain('28');
    expect(badges[3]).toContain('Low');

    const card2Text = (cards[1] as HTMLElement).textContent ?? '';
    expect(card2Text).toContain('City #9');
    expect(card2Text).not.toContain('–'); // single budgetMin === budgetMax

    const card4Text = (cards[3] as HTMLElement).textContent ?? '';
    expect(card4Text).toContain('Capped');

    const countEl = fixture.nativeElement.querySelector('[data-testid="suggestions-count"]');
    expect(countEl?.textContent).toContain('Showing 1–4 of 4 matches');
  });

  it('navigates with merged query params on scope toggle, minScore change, and page change', async () => {
    await createComponent(
      { scope: 'city', minScore: '40', page: '1' },
      { content: [makeSuggestion()], page: 1, size: 20, totalElements: 45, totalPages: 3 },
    );
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const allBtn = fixture.nativeElement.querySelector('[data-testid="suggestions-scope-all"]') as HTMLButtonElement;
    allBtn.click();
    expect(navSpy).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { scope: 'all', page: 0 },
        queryParamsHandling: 'merge',
      }),
    );

    const minSelect = fixture.nativeElement.querySelector('[data-testid="suggestions-min-score"]') as HTMLSelectElement;
    minSelect.value = '80';
    minSelect.dispatchEvent(new Event('change'));
    expect(navSpy).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { minScore: 80, page: 0 },
        queryParamsHandling: 'merge',
      }),
    );

    const nextBtn = fixture.nativeElement.querySelector('[data-testid="suggestions-next-page"]') as HTMLButtonElement;
    nextBtn.click();
    expect(navSpy).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { page: 2 },
        queryParamsHandling: 'merge',
      }),
    );
  });

  it('sanitizes invalid URL query params and auto-redirects out-of-range page back to page 0', async () => {
    await createComponent(
      { scope: 'invalid', minScore: '55', page: '-3' },
      { content: [makeSuggestion()], page: 0, size: 20, totalElements: 1, totalPages: 1 },
    );

    expect(suggestionServiceSpy.getSuggestions).toHaveBeenCalledWith({
      page: 0,
      size: 20,
      scope: 'city',
      minScore: 0,
    });

    // Out-of-range page=5 when totalElements=10, content=[] -> auto-redirect to page 0
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    suggestionServiceSpy.getSuggestions.mockReturnValue(
      of({ content: [], page: 5, size: 20, totalElements: 10, totalPages: 1 }),
    );
    queryParamMap$.next(convertToParamMap({ page: '5' }));
    fixture.detectChanges();

    expect(navSpy).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { page: 0 },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      }),
    );
  });

  it('reloads suggestions when LanguageService switches language and uses only logical Tailwind classes', async () => {
    await createComponent();
    expect(suggestionServiceSpy.getSuggestions).toHaveBeenCalledTimes(1);

    languageService.setLanguage('ar');
    fixture.detectChanges();

    expect(suggestionServiceSpy.getSuggestions).toHaveBeenCalledTimes(2);

    const allElements = fixture.nativeElement.querySelectorAll('*');
    allElements.forEach((el: Element) => {
      if (typeof el.className === 'string') {
        expect(el.className).not.toMatch(
          /\b(ml-|mr-|pl-|pr-|text-left|text-right|left-|right-|border-l|border-r)/,
        );
      }
    });
  });

  it('toggles "Why this score?" panel with aria-expanded/aria-controls, renders dynamic score/max from response, and resets on query change (SCRUM-342)', async () => {
    const dynamicMaxItem = makeSuggestion({
      profileId: 77,
      score: {
        totalScore: 81,
        cityScore: 40,
        cityMax: 40,
        budgetScore: 20,
        budgetMax: 25,
        moveInScore: 11,
        moveInMax: 20,
        lifestyleScore: 10,
        lifestyleMax: 15,
        conflictPenalty: 0,
        differentCityCapApplied: false,
        differentCityCap: 30,
      },
    });

    await createComponent(
      {},
      { content: [dynamicMaxItem], page: 0, size: 20, totalElements: 1, totalPages: 1 },
    );

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-testid="suggestion-why-btn"]',
    ) as HTMLButtonElement;
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn.tagName).toBe('BUTTON');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn.getAttribute('aria-controls')).toBe('score-breakdown-77');
    expect(fixture.nativeElement.querySelector('[data-testid="suggestion-breakdown-panel"]')).toBeNull();

    // Expand
    toggleBtn.click();
    fixture.detectChanges();

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    const panel = fixture.nativeElement.querySelector(
      '[data-testid="suggestion-breakdown-panel"]',
    ) as HTMLElement;
    expect(panel).toBeTruthy();
    expect(panel.id).toBe('score-breakdown-77');
    expect(panel.querySelector('[data-testid="breakdown-row-city"]')?.textContent).toContain('40 / 40');
    expect(panel.querySelector('[data-testid="breakdown-row-budget"]')?.textContent).toContain('20 / 25');
    expect(panel.querySelector('[data-testid="breakdown-row-movein"]')?.textContent).toContain('11 / 20');
    expect(panel.querySelector('[data-testid="breakdown-row-lifestyle"]')?.textContent).toContain('10 / 15');
    expect(panel.querySelector('[data-testid="breakdown-conflict-penalty"]')).toBeNull();
    expect(panel.querySelector('[data-testid="breakdown-different-city-cap"]')).toBeNull();

    // Query change resets expanded panels
    queryParamMap$.next(convertToParamMap({ scope: 'all', page: '0' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="suggestion-breakdown-panel"]')).toBeNull();
  });

  it('shows conflictPenalty row and differentCityCap note using response values when present (SCRUM-342)', async () => {
    const penalizedCrossCity = makeSuggestion({
      profileId: 88,
      score: {
        totalScore: 18,
        cityScore: 0,
        cityMax: 35,
        budgetScore: 24,
        budgetMax: 30,
        moveInScore: 15,
        moveInMax: 20,
        lifestyleScore: 10,
        lifestyleMax: 15,
        conflictPenalty: 20,
        differentCityCapApplied: true,
        differentCityCap: 30,
      },
    });

    await createComponent(
      { scope: 'all' },
      { content: [penalizedCrossCity], page: 0, size: 20, totalElements: 1, totalPages: 1 },
    );

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-testid="suggestion-why-btn"]',
    ) as HTMLButtonElement;
    toggleBtn.click();
    fixture.detectChanges();

    const penaltyRow = fixture.nativeElement.querySelector(
      '[data-testid="breakdown-conflict-penalty"]',
    ) as HTMLElement;
    expect(penaltyRow).toBeTruthy();
    expect(penaltyRow.textContent).toContain('−20');

    const capNote = fixture.nativeElement.querySelector(
      '[data-testid="breakdown-different-city-cap"]',
    ) as HTMLElement;
    expect(capNote).toBeTruthy();
    expect(capNote.textContent).toContain('30');
  });

  it('shows 404 no-profile CTA linking to /roommates/profile and hides filters/toggle (SCRUM-343)', async () => {
    localStorage.clear();
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));
    const notFound = new HttpErrorResponse({
      status: 404,
      error: { status: 404, title: 'Not Found', detail: 'Roommate profile not found' },
    });
    suggestionServiceSpy = {
      getSuggestions: vi.fn().mockReturnValue(throwError(() => notFound)),
      setActive: vi.fn(),
    };
    profileServiceSpy = {
      getMyProfile: vi.fn().mockReturnValue(throwError(() => notFound)),
    };

    await TestBed.configureTestingModule({
      imports: [
        SuggestedMatchesComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: translations, ar: translations },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        LanguageService,
        { provide: RoommateSuggestionService, useValue: suggestionServiceSpy },
        { provide: RoommateProfileService, useValue: profileServiceSpy },
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParamMap$.asObservable() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SuggestedMatchesComponent);
    fixture.detectChanges();

    const noProfileEl = fixture.nativeElement.querySelector(
      '[data-testid="suggestions-no-profile"]',
    ) as HTMLElement;
    expect(noProfileEl).toBeTruthy();
    const ctaLink = noProfileEl.querySelector('a') as HTMLAnchorElement;
    expect(ctaLink.getAttribute('href')).toBe('/roommates/profile');
    expect(fixture.nativeElement.querySelector('[data-testid="suggestions-scope-city"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="suggestions-toggle-active"]')).toBeNull();
  });

  it('shows Search all cities CTA on default empty results and Reset filters CTA on filtered empty results (SCRUM-343)', async () => {
    const emptyPage: RoommateSuggestionPageResponse = {
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
    };

    await createComponent({}, emptyPage);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const searchAllBtn = fixture.nativeElement.querySelector(
      '[data-testid="suggestions-search-all-btn"]',
    ) as HTMLButtonElement;
    expect(searchAllBtn).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="suggestions-reset-filters-btn"]')).toBeNull();

    searchAllBtn.click();
    expect(navSpy).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { scope: 'all', minScore: 0, page: 0 },
        queryParamsHandling: 'merge',
      }),
    );

    // Filtered empty state (minScore=60) -> shows Reset filters instead
    queryParamMap$.next(convertToParamMap({ scope: 'city', minScore: '60', page: '0' }));
    fixture.detectChanges();

    const resetBtn = fixture.nativeElement.querySelector(
      '[data-testid="suggestions-reset-filters-btn"]',
    ) as HTMLButtonElement;
    expect(resetBtn).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="suggestions-search-all-btn"]')).toBeNull();

    resetBtn.click();
    expect(navSpy).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { scope: 'city', minScore: 0, page: 0 },
        queryParamsHandling: 'merge',
      }),
    );
  });

  it('toggles profile active/paused without confirm dialog, disables while loading, shows paused banner, and preserves state on error (SCRUM-343)', async () => {
    await createComponent();

    const statusBadge = fixture.nativeElement.querySelector(
      '[data-testid="suggestions-profile-status"]',
    ) as HTMLElement;
    expect(statusBadge.textContent).toContain('Active');
    expect(fixture.nativeElement.querySelector('[data-testid="suggestions-paused-banner"]')).toBeNull();

    const toggleSubject = new Subject<RoommateProfileResponse>();
    suggestionServiceSpy.setActive.mockReturnValue(toggleSubject.asObservable());

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-testid="suggestions-toggle-active"]',
    ) as HTMLButtonElement;
    toggleBtn.click();
    fixture.detectChanges();

    expect(suggestionServiceSpy.setActive).toHaveBeenCalledWith(false);
    expect(toggleBtn.disabled).toBe(true);

    // Complete pause
    toggleSubject.next({ ...myActiveProfile, active: false });
    toggleSubject.complete();
    fixture.detectChanges();

    expect(toggleBtn.disabled).toBe(false);
    expect(
      fixture.nativeElement.querySelector('[data-testid="suggestions-profile-status"]')?.textContent,
    ).toContain('Paused');
    expect(
      fixture.nativeElement.querySelector('[data-testid="suggestions-paused-banner"]'),
    ).toBeTruthy();

    // Error when resuming -> keeps paused state & shows ProblemDetail alert
    suggestionServiceSpy.setActive.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { status: 500, title: 'Error', detail: 'Database temporarily unavailable' },
          }),
      ),
    );

    toggleBtn.click();
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="suggestions-profile-status"]')?.textContent,
    ).toContain('Paused');
    const toggleErr = fixture.nativeElement.querySelector(
      '[data-testid="suggestions-toggle-error"]',
    ) as HTMLElement;
    expect(toggleErr).toBeTruthy();
    expect(toggleErr.textContent).toContain('Database temporarily unavailable');
  });
});
