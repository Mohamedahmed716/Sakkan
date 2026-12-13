import { registerLocaleData } from '@angular/common';
import localeAr from '@angular/common/locales/ar';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { AppLang, LanguageService } from '../../../core/services/language.service';
import { LocationOption, RoommateProfileResponse } from '../models/roommate.model';
import { RoommateProfileService } from '../services/roommate-profile.service';
import { RoommateProfilePageComponent } from './roommate-profile-page.component';

registerLocaleData(localeAr);

const TEST_TRANSLATIONS = {
  en: {
    ROOMMATES: {
      PAGE: {
        TITLE: 'Roommate Profile',
        SUBTITLE_CREATE: 'Set up your roommate preferences.',
        SUBTITLE_VIEW: 'Review your saved roommate preferences.',
        SUBTITLE_EDIT: 'Update your roommate preferences.',
        LOADING: 'Loading your roommate profile...',
      },
      STATUS: {
        ACTIVE: 'Active',
        PAUSED: 'Paused',
      },
      SECTIONS: {
        LOCATION: 'Preferred Location',
        BUDGET_AND_TIMING: 'Budget & Move-in Date',
        LIFESTYLE: 'Lifestyle Preferences',
        BIO: 'About You',
      },
      VIEW: {
        CITY_LABEL: 'Preferred City',
        BUDGET_LABEL: 'Monthly Budget Range',
        MOVE_IN_LABEL: 'Preferred Move-in Date',
        LIFESTYLE_LABEL: 'Lifestyle Tags',
        BIO_LABEL: 'Bio',
        BIO_EMPTY: 'No bio added yet.',
        TAGS_EMPTY: 'No lifestyle tags selected.',
        LAST_UPDATED: 'Last updated',
      },
      FORM: {
        CREATE_TITLE: 'Create Roommate Profile',
        CREATE_SUBTITLE: 'Enter your preferences.',
        EDIT_TITLE: 'Edit Roommate Profile',
        EDIT_SUBTITLE: 'Update your preferences.',
        GOVERNORATE_LABEL: 'Governorate',
        GOVERNORATE_PLACEHOLDER: 'Select a governorate',
        CITY_LABEL: 'City',
        CITY_PLACEHOLDER: 'Select a city',
        CITY_SELECT_GOVERNORATE_FIRST: 'Select a governorate first',
        CITY_LOADING: 'Loading cities...',
        CITY_EMPTY: 'No cities available',
        CURRENCY_LABEL: 'Currency',
        CURRENCY_EGP: 'EGP',
        CURRENCY_USD: 'USD',
        BUDGET_MIN_LABEL: 'Min Budget',
        BUDGET_MAX_LABEL: 'Max Budget',
        MOVE_IN_DATE_LABEL: 'Move-in Date',
        LIFESTYLE_LABEL: 'Lifestyle Tags',
        LIFESTYLE_HINT: 'Choose tags.',
        TAG_SWAPPED: 'Replaced {{removed}} with {{selected}}.',
        BIO_LABEL: 'Bio',
        BIO_PLACEHOLDER: 'Tell us about yourself',
        BIO_COUNTER: '{{count}} / 500',
      },
      TAGS: {
        NON_SMOKER: 'Non-smoker',
        SMOKER: 'Smoker',
        PET_FRIENDLY: 'Pet friendly',
        NO_PETS: 'No pets',
        EARLY_BIRD: 'Early bird',
        NIGHT_OWL: 'Night owl',
        QUIET: 'Quiet',
        SOCIAL: 'Social',
        TIDY: 'Tidy',
        GUESTS_OK: 'Guests OK',
        STUDIOUS: 'Studious',
        WORK_FROM_HOME: 'Work from home',
      },
      VALIDATION: {
        GOVERNORATE_REQUIRED: 'Required',
        CITY_REQUIRED: 'Required',
        BUDGET_MIN_REQUIRED: 'Required',
        BUDGET_MIN_POSITIVE: 'Positive',
        BUDGET_MAX_REQUIRED: 'Required',
        BUDGET_MAX_POSITIVE: 'Positive',
        BUDGET_DECIMALS: 'Max 2 decimals',
        BUDGET_RANGE: 'Max >= Min',
        MOVE_IN_REQUIRED: 'Required',
        MOVE_IN_PAST: 'Not in past',
        BIO_MAX_LENGTH: 'Max 500',
        CONTRADICTORY_TAGS: 'Contradictory tags',
      },
      ACTIONS: {
        CREATE_SUBMIT: 'Create Profile',
        SAVE_CHANGES: 'Save Changes',
        SAVING: 'Saving...',
        EDIT_PROFILE: 'Edit Profile',
        CANCEL: 'Cancel',
        RETRY: 'Retry',
      },
      FEEDBACK: {
        CREATED_SUCCESS: 'Your roommate profile has been created.',
        UPDATED_SUCCESS: 'Your roommate profile has been updated.',
      },
      ERRORS: {
        LOAD_ERROR: 'Could not load your roommate profile. Please try again.',
        LOCATIONS_LOAD_ERROR: 'Could not load locations.',
        ALREADY_EXISTS: 'You already have a roommate profile.',
        SUBMIT_ERROR: 'Could not save your roommate profile.',
      },
    },
  },
  ar: {
    ROOMMATES: {
      PAGE: {
        TITLE: 'ملف شريك السكن',
        SUBTITLE_CREATE: 'حدد تفضيلاتك.',
        SUBTITLE_VIEW: 'راجع تفضيلاتك.',
        SUBTITLE_EDIT: 'حدّث تفضيلاتك.',
        LOADING: 'جارٍ التحميل...',
      },
      STATUS: {
        ACTIVE: 'نشط',
        PAUSED: 'متوقف مؤقتاً',
      },
      SECTIONS: {
        LOCATION: 'الموقع المفضل',
        BUDGET_AND_TIMING: 'الميزانية وتاريخ الانتقال',
        LIFESTYLE: 'تفضيلات نمط الحياة',
        BIO: 'نبذة عنك',
      },
      VIEW: {
        CITY_LABEL: 'المدينة المفضلة',
        BUDGET_LABEL: 'نطاق الميزانية الشهرية',
        MOVE_IN_LABEL: 'تاريخ الانتقال المفضل',
        LIFESTYLE_LABEL: 'وسوم نمط الحياة',
        BIO_LABEL: 'النبذة',
        BIO_EMPTY: 'لم تتم إضافة نبذة بعد.',
        TAGS_EMPTY: 'لم يتم اختيار وسوم نمط حياة.',
        LAST_UPDATED: 'آخر تحديث',
      },
      FORM: {
        CREATE_TITLE: 'إنشاء ملف شريك السكن',
        CREATE_SUBTITLE: 'أدخل تفضيلاتك.',
        EDIT_TITLE: 'تعديل ملف شريك السكن',
        EDIT_SUBTITLE: 'حدّث تفضيلاتك.',
        GOVERNORATE_LABEL: 'المحافظة',
        GOVERNORATE_PLACEHOLDER: 'اختر المحافظة',
        CITY_LABEL: 'المدينة',
        CITY_PLACEHOLDER: 'اختر المدينة',
        CITY_SELECT_GOVERNORATE_FIRST: 'اختر المحافظة أولاً',
        CITY_LOADING: 'جارٍ تحميل المدن...',
        CITY_EMPTY: 'لا توجد مدن',
        CURRENCY_LABEL: 'العملة',
        CURRENCY_EGP: 'جنيه مصري',
        CURRENCY_USD: 'دولار أمريكي',
        BUDGET_MIN_LABEL: 'الحد الأدنى',
        BUDGET_MAX_LABEL: 'الحد الأقصى',
        MOVE_IN_DATE_LABEL: 'تاريخ الانتقال',
        LIFESTYLE_LABEL: 'وسوم نمط الحياة',
        LIFESTYLE_HINT: 'اختر الوسوم.',
        TAG_SWAPPED: 'تم استبدال {{removed}} بـ {{selected}}.',
        BIO_LABEL: 'النبذة',
        BIO_PLACEHOLDER: 'نبذة',
        BIO_COUNTER: '{{count}} / 500',
      },
      TAGS: {
        NON_SMOKER: 'غير مدخن',
        SMOKER: 'مدخن',
        PET_FRIENDLY: 'مرحب بالحيوانات الأليفة',
        NO_PETS: 'بدون حيوانات أليفة',
        EARLY_BIRD: 'يستيقظ مبكراً',
        NIGHT_OWL: 'يسهر ليلاً',
        QUIET: 'هادئ',
        SOCIAL: 'اجتماعي',
        TIDY: 'منظم ونظيف',
        GUESTS_OK: 'يرحب بالضيوف',
        STUDIOUS: 'مهتم بالدراسة',
        WORK_FROM_HOME: 'يعمل من المنزل',
      },
      VALIDATION: {
        GOVERNORATE_REQUIRED: 'مطلوب',
        CITY_REQUIRED: 'مطلوب',
        BUDGET_MIN_REQUIRED: 'مطلوب',
        BUDGET_MIN_POSITIVE: 'موجب',
        BUDGET_MAX_REQUIRED: 'مطلوب',
        BUDGET_MAX_POSITIVE: 'موجب',
        BUDGET_DECIMALS: 'رقمان',
        BUDGET_RANGE: 'نطاق غير صالح',
        MOVE_IN_REQUIRED: 'مطلوب',
        MOVE_IN_PAST: 'ليس في الماضي',
        BIO_MAX_LENGTH: '500',
        CONTRADICTORY_TAGS: 'متعارضة',
      },
      ACTIONS: {
        CREATE_SUBMIT: 'إنشاء الملف',
        SAVE_CHANGES: 'حفظ التغييرات',
        SAVING: 'جارٍ الحفظ...',
        EDIT_PROFILE: 'تعديل الملف',
        CANCEL: 'إلغاء',
        RETRY: 'إعادة المحاولة',
      },
      FEEDBACK: {
        CREATED_SUCCESS: 'تم إنشاء ملف شريك السكن بنجاح.',
        UPDATED_SUCCESS: 'تم تحديث ملف شريك السكن بنجاح.',
      },
      ERRORS: {
        LOAD_ERROR: 'تعذر تحميل ملف شريك السكن.',
        LOCATIONS_LOAD_ERROR: 'تعذر تحميل المواقع.',
        ALREADY_EXISTS: 'لديك ملف بالفعل.',
        SUBMIT_ERROR: 'تعذر الحفظ.',
      },
    },
  },
};

function futureIsoDate(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('RoommateProfilePageComponent', () => {
  const govs: LocationOption[] = [{ id: 1, parentId: null, type: 'GOVERNORATE', name: 'Cairo' }];
  const cities: LocationOption[] = [{ id: 4, parentId: 1, type: 'CITY', name: 'New Cairo' }];
  const moveInDate = futureIsoDate(20);

  const profileEn: RoommateProfileResponse = {
    id: 101,
    tenantId: 42,
    cityId: 4,
    governorateId: 1,
    cityName: 'New Cairo',
    budgetMin: 5000,
    budgetMax: 8000,
    budgetCurrency: 'EGP',
    moveInDate,
    lifestyleTags: ['NON_SMOKER', 'QUIET'],
    bio: 'Tidy engineering student',
    active: true,
    createdAt: '2026-12-13T10:00:00Z',
    updatedAt: '2026-12-13T11:30:00Z',
  };

  const profileAr: RoommateProfileResponse = {
    ...profileEn,
    cityName: 'القاهرة الجديدة',
  };

  let serviceSpy: {
    getMyProfile: ReturnType<typeof vi.fn>;
    getGovernorates: ReturnType<typeof vi.fn>;
    getCities: ReturnType<typeof vi.fn>;
    createProfile: ReturnType<typeof vi.fn>;
    updateMyProfile: ReturnType<typeof vi.fn>;
  };
  let langSignal: ReturnType<typeof signal<AppLang>>;

  async function setup(getMyProfileImpl: () => ReturnType<RoommateProfileService['getMyProfile']>): Promise<ComponentFixture<RoommateProfilePageComponent>> {
    langSignal = signal<AppLang>('en');
    serviceSpy = {
      getMyProfile: vi.fn().mockImplementation(getMyProfileImpl),
      getGovernorates: vi.fn().mockReturnValue(of(govs)),
      getCities: vi.fn().mockReturnValue(of(cities)),
      createProfile: vi.fn().mockReturnValue(of(profileEn)),
      updateMyProfile: vi.fn().mockReturnValue(of({ ...profileEn, budgetMin: 6000, budgetMax: 9000 })),
    };

    await TestBed.configureTestingModule({
      imports: [
        RoommateProfilePageComponent,
        TranslocoTestingModule.forRoot({
          langs: TEST_TRANSLATIONS,
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [
        { provide: RoommateProfileService, useValue: serviceSpy },
        { provide: LanguageService, useValue: { currentLang: langSignal.asReadonly() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(RoommateProfilePageComponent);
    fixture.detectChanges();
    return fixture;
  }

  function setValue(fixture: ComponentFixture<RoommateProfilePageComponent>, testId: string, value: string): void {
    const el = fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLInputElement | HTMLSelectElement;
    expect(el, testId).toBeTruthy();
    el.value = value;
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input'));
    el.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  it('renders Create form when GET /me returns 404, transitions to View mode and shows created toast on save', async () => {
    const fixture = await setup(() => throwError(() => new HttpErrorResponse({ status: 404 })));

    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-form"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-cancel"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeNull();

    setValue(fixture, 'roommate-governorate', '1');
    setValue(fixture, 'roommate-city', '4');
    setValue(fixture, 'roommate-budget-min', '5000');
    setValue(fixture, 'roommate-budget-max', '8000');
    setValue(fixture, 'roommate-move-in-date', moveInDate);

    const form = fixture.nativeElement.querySelector('[data-testid="roommate-profile-form"]') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-city"]').textContent).toContain('New Cairo');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-toast"]').textContent).toContain(
      'Your roommate profile has been created.',
    );
  });

  it('renders My Profile summary view when GET /me returns 200 (including empty tags/bio and paused state)', async () => {
    const fixture = await setup(() => of(profileEn));

    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-city"]').textContent).toContain('New Cairo');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-budget"]').textContent).toContain('EGP');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-budget"]').textContent).toContain('5,000');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-budget"]').textContent).toContain('8,000');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-move-in"]').textContent.trim()).not.toBe('');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-tags"]').textContent).toContain('Non-smoker');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-tags"]').textContent).toContain('Quiet');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-bio"]').textContent).toContain('Tidy engineering student');
    expect(fixture.nativeElement.textContent).toContain('Active');

    TestBed.resetTestingModule();
    const pausedEmpty: RoommateProfileResponse = {
      ...profileEn,
      lifestyleTags: [],
      bio: null,
      active: false,
    };
    const pausedFixture = await setup(() => of(pausedEmpty));
    expect(pausedFixture.nativeElement.querySelector('[data-testid="roommate-view-tags"]').textContent).toContain(
      'No lifestyle tags selected.',
    );
    expect(pausedFixture.nativeElement.querySelector('[data-testid="roommate-view-bio"]').textContent).toContain(
      'No bio added yet.',
    );
    expect(pausedFixture.nativeElement.textContent).toContain('Paused');
  });

  it('shows retryable error alert on 500 without entering Create mode and reloads on Retry', async () => {
    let attempts = 0;
    const fixture = await setup(() => {
      attempts++;
      if (attempts === 1) {
        return throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'DB unavailable' } }));
      }
      return of(profileEn);
    });

    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-form"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeNull();
    const retryWrapper = fixture.nativeElement.querySelector('[data-testid="roommate-retry-btn"]') as HTMLElement;
    expect(retryWrapper).toBeTruthy();

    const retryBtn = (retryWrapper.querySelector('button') ?? retryWrapper) as HTMLButtonElement;
    retryBtn.click();
    fixture.detectChanges();

    expect(serviceSpy.getMyProfile).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeTruthy();
  });

  it('supports Edit Profile -> Cancel without HTTP writes and Edit Profile -> Save with updated toast', async () => {
    const fixture = await setup(() => of(profileEn));

    const editWrapper = fixture.nativeElement.querySelector('[data-testid="roommate-edit-btn"]') as HTMLElement;
    ((editWrapper.querySelector('button') ?? editWrapper) as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-form"]')).toBeTruthy();
    const cancelWrapper = fixture.nativeElement.querySelector('[data-testid="roommate-cancel"]') as HTMLElement;
    expect(cancelWrapper).toBeTruthy();

    ((cancelWrapper.querySelector('button') ?? cancelWrapper) as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(serviceSpy.updateMyProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeTruthy();

    const editAgain = fixture.nativeElement.querySelector('[data-testid="roommate-edit-btn"]') as HTMLElement;
    ((editAgain.querySelector('button') ?? editAgain) as HTMLButtonElement).click();
    fixture.detectChanges();

    setValue(fixture, 'roommate-budget-min', '6000');
    setValue(fixture, 'roommate-budget-max', '9000');
    const form = fixture.nativeElement.querySelector('[data-testid="roommate-profile-form"]') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(serviceSpy.updateMyProfile).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-budget"]').textContent).toContain('6,000');
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-toast"]').textContent).toContain(
      'Your roommate profile has been updated.',
    );
  });

  it('recovers into View mode via GET /me when Form 17 emits conflictDetected on 409', async () => {
    let calls = 0;
    const fixture = await setup(() => {
      calls++;
      return calls === 1 ? throwError(() => new HttpErrorResponse({ status: 404 })) : of(profileEn);
    });

    serviceSpy.createProfile.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409 })));

    setValue(fixture, 'roommate-governorate', '1');
    setValue(fixture, 'roommate-city', '4');
    setValue(fixture, 'roommate-budget-min', '5000');
    setValue(fixture, 'roommate-budget-max', '8000');
    setValue(fixture, 'roommate-move-in-date', moveInDate);

    const form = fixture.nativeElement.querySelector('[data-testid="roommate-profile-form"]') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(serviceSpy.getMyProfile).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-view"]')).toBeTruthy();
  });

  it('reloads GET /me on language switch in View mode (rendering Arabic dates without NG0701) and skips reload in Edit mode', async () => {
    const fixture = await setup(() => of(langSignal() === 'ar' ? profileAr : profileEn));

    expect(serviceSpy.getMyProfile).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-city"]').textContent).toContain('New Cairo');

    langSignal.set('ar');
    fixture.detectChanges();

    expect(serviceSpy.getMyProfile).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-city"]').textContent).toContain(
      'القاهرة الجديدة',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-view-move-in"]').textContent.trim()).not.toBe('');

    const editWrapper = fixture.nativeElement.querySelector('[data-testid="roommate-edit-btn"]') as HTMLElement;
    ((editWrapper.querySelector('button') ?? editWrapper) as HTMLButtonElement).click();
    fixture.detectChanges();

    langSignal.set('en');
    fixture.detectChanges();

    expect(serviceSpy.getMyProfile).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[data-testid="roommate-profile-form"]')).toBeTruthy();
  });
});
