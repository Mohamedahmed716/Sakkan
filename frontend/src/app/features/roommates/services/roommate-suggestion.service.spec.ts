import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppLang, LanguageService } from '../../../core/services/language.service';
import {
  RoommateProfileResponse,
  RoommateSuggestionPageResponse,
} from '../models/roommate-suggestion.model';
import { RoommateSuggestionService } from './roommate-suggestion.service';

describe('RoommateSuggestionService (SCRUM-340)', () => {
  let service: RoommateSuggestionService;
  let httpMock: HttpTestingController;
  const langSignal = signal<AppLang>('en');

  const samplePage: RoommateSuggestionPageResponse = {
    content: [
      {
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
        bio: 'Quiet software engineer.',
        updatedAt: '2026-12-10T14:30:00Z',
        score: {
          totalScore: 92,
          cityScore: 35,
          cityMax: 35,
          budgetScore: 27,
          budgetMax: 30,
          moveInScore: 20,
          moveInMax: 20,
          lifestyleScore: 10,
          lifestyleMax: 15,
          conflictPenalty: 0,
          differentCityCapApplied: false,
          differentCityCap: 30,
        },
      },
    ],
    page: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
  };

  const sampleProfile: RoommateProfileResponse = {
    id: 11,
    tenantId: 42,
    cityId: 4,
    governorateId: 1,
    cityName: 'New Cairo',
    budgetMin: 5000,
    budgetMax: 8000,
    budgetCurrency: 'EGP',
    moveInDate: '2027-02-01',
    lifestyleTags: ['NON_SMOKER', 'QUIET'],
    bio: 'Tidy student',
    active: false,
    createdAt: '2026-12-13T10:00:00Z',
    updatedAt: '2026-12-15T10:00:00Z',
  };

  beforeEach(() => {
    langSignal.set('en');
    TestBed.configureTestingModule({
      providers: [
        RoommateSuggestionService,
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: LanguageService,
          useValue: { currentLang: langSignal.asReadonly() },
        },
      ],
    });

    service = TestBed.inject(RoommateSuggestionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches GET /api/roommates/suggestions with explicit query params (including 0) and Accept-Language header', () => {
    let actual: RoommateSuggestionPageResponse | undefined;

    service.getSuggestions({ page: 0, size: 20, scope: 'all', minScore: 0 }).subscribe((res) => {
      actual = res;
    });

    const req = httpMock.expectOne((r) => r.url === '/api/roommates/suggestions');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept-Language')).toBe('en');
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('20');
    expect(req.request.params.get('scope')).toBe('all');
    expect(req.request.params.get('minScore')).toBe('0');
    req.flush(samplePage);
    expect(actual).toEqual(samplePage);
  });

  it('omits undefined query params and sends Arabic Accept-Language when language is ar', () => {
    langSignal.set('ar');
    let actual: RoommateSuggestionPageResponse | undefined;

    service.getSuggestions().subscribe((res) => {
      actual = res;
    });

    const req = httpMock.expectOne('/api/roommates/suggestions');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept-Language')).toBe('ar');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(samplePage);
    expect(actual?.content.length).toBe(1);
  });

  it('propagates 404 ProblemDetail error when caller has no roommate profile', () => {
    let errorResponse: HttpErrorResponse | undefined;

    service.getSuggestions({ page: 0, size: 20 }).subscribe({
      error: (err: HttpErrorResponse) => {
        errorResponse = err;
      },
    });

    const req = httpMock.expectOne((r) => r.url === '/api/roommates/suggestions');
    req.flush(
      { status: 404, title: 'Not Found', detail: 'Roommate profile not found' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(errorResponse?.status).toBe(404);
    expect(errorResponse?.error?.detail).toBe('Roommate profile not found');
  });

  it('toggles profile active status via PATCH /api/roommates/profile/me/active with Accept-Language', () => {
    langSignal.set('ar');
    let actual: RoommateProfileResponse | undefined;

    service.setActive(false).subscribe((res) => {
      actual = res;
    });

    const req = httpMock.expectOne('/api/roommates/profile/me/active');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.headers.get('Accept-Language')).toBe('ar');
    expect(req.request.body).toEqual({ active: false });
    req.flush(sampleProfile);
    expect(actual).toEqual(sampleProfile);
  });

  it('propagates ProblemDetail error from PATCH /api/roommates/profile/me/active', () => {
    let errorResponse: HttpErrorResponse | undefined;

    service.setActive(true).subscribe({
      error: (err: HttpErrorResponse) => {
        errorResponse = err;
      },
    });

    const req = httpMock.expectOne('/api/roommates/profile/me/active');
    req.flush(
      { status: 500, title: 'Internal Server Error', detail: 'Unexpected failure' },
      { status: 500, statusText: 'Internal Server Error' },
    );

    expect(errorResponse?.status).toBe(500);
    expect(errorResponse?.error?.detail).toBe('Unexpected failure');
  });
});
