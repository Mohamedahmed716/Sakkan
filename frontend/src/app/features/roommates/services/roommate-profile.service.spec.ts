import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppLang, LanguageService } from '../../../core/services/language.service';
import {
  LocationOption,
  RoommateProfileResponse,
  UpsertRoommateProfileRequest,
} from '../models/roommate.model';
import { RoommateProfileService } from './roommate-profile.service';

describe('RoommateProfileService', () => {
  let service: RoommateProfileService;
  let httpMock: HttpTestingController;
  const langSignal = signal<AppLang>('en');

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
    active: true,
    createdAt: '2026-12-13T10:00:00Z',
    updatedAt: '2026-12-13T10:00:00Z',
  };

  const sampleRequest: UpsertRoommateProfileRequest = {
    cityId: 4,
    budgetMin: 5000,
    budgetMax: 8000,
    budgetCurrency: 'EGP',
    moveInDate: '2027-02-01',
    lifestyleTags: ['NON_SMOKER', 'QUIET'],
    bio: 'Tidy student',
  };

  beforeEach(() => {
    langSignal.set('en');
    TestBed.configureTestingModule({
      providers: [
        RoommateProfileService,
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: LanguageService,
          useValue: { currentLang: langSignal.asReadonly() },
        },
      ],
    });

    service = TestBed.inject(RoommateProfileService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should fetch governorates with current Accept-Language header (en and ar)', () => {
    const govsEn: LocationOption[] = [{ id: 1, parentId: null, type: 'GOVERNORATE', name: 'Cairo' }];
    let actual: LocationOption[] | undefined;

    service.getGovernorates().subscribe((res) => (actual = res));
    const reqEn = httpMock.expectOne('/api/locations/governorates');
    expect(reqEn.request.method).toBe('GET');
    expect(reqEn.request.headers.get('Accept-Language')).toBe('en');
    reqEn.flush(govsEn);
    expect(actual).toEqual(govsEn);

    langSignal.set('ar');
    const govsAr: LocationOption[] = [{ id: 1, parentId: null, type: 'GOVERNORATE', name: 'القاهرة' }];
    service.getGovernorates().subscribe((res) => (actual = res));
    const reqAr = httpMock.expectOne('/api/locations/governorates');
    expect(reqAr.request.method).toBe('GET');
    expect(reqAr.request.headers.get('Accept-Language')).toBe('ar');
    reqAr.flush(govsAr);
    expect(actual).toEqual(govsAr);
  });

  it('should fetch cities by parentId query param with Accept-Language header', () => {
    langSignal.set('ar');
    const cities: LocationOption[] = [{ id: 4, parentId: 1, type: 'CITY', name: 'القاهرة الجديدة' }];
    let actual: LocationOption[] | undefined;

    service.getCities(1).subscribe((res) => (actual = res));
    const req = httpMock.expectOne((r) => r.url === '/api/locations/cities' && r.params.get('parentId') === '1');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept-Language')).toBe('ar');
    req.flush(cities);
    expect(actual).toEqual(cities);
  });

  it('should fetch the authenticated tenant profile via GET /api/roommates/profile/me', () => {
    let actual: RoommateProfileResponse | undefined;

    service.getMyProfile().subscribe((res) => (actual = res));
    const reqEn = httpMock.expectOne('/api/roommates/profile/me');
    expect(reqEn.request.method).toBe('GET');
    expect(reqEn.request.headers.get('Accept-Language')).toBe('en');
    reqEn.flush(sampleProfile);
    expect(actual).toEqual(sampleProfile);

    langSignal.set('ar');
    const arProfile = { ...sampleProfile, cityName: 'القاهرة الجديدة' };
    service.getMyProfile().subscribe((res) => (actual = res));
    const reqAr = httpMock.expectOne('/api/roommates/profile/me');
    expect(reqAr.request.method).toBe('GET');
    expect(reqAr.request.headers.get('Accept-Language')).toBe('ar');
    reqAr.flush(arProfile);
    expect(actual).toEqual(arProfile);
  });

  it('should create a profile via POST /api/roommates/profile with payload and Accept-Language', () => {
    langSignal.set('ar');
    let actual: RoommateProfileResponse | undefined;

    service.createProfile(sampleRequest).subscribe((res) => (actual = res));
    const req = httpMock.expectOne('/api/roommates/profile');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(sampleRequest);
    expect(req.request.headers.get('Accept-Language')).toBe('ar');
    req.flush(sampleProfile, { status: 201, statusText: 'Created' });
    expect(actual).toEqual(sampleProfile);
  });

  it('should update the profile via PUT /api/roommates/profile/me with payload and Accept-Language', () => {
    const updatePayload: UpsertRoommateProfileRequest = {
      ...sampleRequest,
      budgetCurrency: 'USD',
      budgetMin: 120,
      budgetMax: 200,
      bio: null,
    };
    let actual: RoommateProfileResponse | undefined;

    service.updateMyProfile(updatePayload).subscribe((res) => (actual = res));
    const req = httpMock.expectOne('/api/roommates/profile/me');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(updatePayload);
    expect(req.request.headers.get('Accept-Language')).toBe('en');
    req.flush({ ...sampleProfile, budgetCurrency: 'USD', budgetMin: 120, budgetMax: 200, bio: null });
    expect(actual?.budgetCurrency).toBe('USD');
    expect(actual?.bio).toBeNull();
  });
});
