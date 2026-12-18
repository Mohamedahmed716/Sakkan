import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, Subject, throwError } from 'rxjs';
import { AppLang, LanguageService } from '../../../core/services/language.service';
import {
  LifestyleTag,
  LocationOption,
  RoommateProfileResponse,
  UpsertRoommateProfileRequest,
} from '../models/roommate.model';
import { RoommateProfileService } from '../services/roommate-profile.service';
import { RoommateProfileFormComponent } from './roommate-profile-form.component';

const TEST_TRANSLATIONS = {
  en: {
    ROOMMATES: {
      SECTIONS: {
        LOCATION: 'Preferred Location',
        BUDGET_AND_TIMING: 'Budget & Move-in Date',
        LIFESTYLE: 'Lifestyle Preferences',
        BIO: 'About You',
      },
      FORM: {
        CREATE_TITLE: 'Create Roommate Profile',
        CREATE_SUBTITLE: 'Tell us your preferred city, monthly budget, move-in date, and lifestyle.',
        EDIT_TITLE: 'Edit Roommate Profile',
        EDIT_SUBTITLE: 'Keep your roommate preferences up to date for better matches.',
        GOVERNORATE_LABEL: 'Governorate',
        GOVERNORATE_PLACEHOLDER: 'Select a governorate',
        CITY_LABEL: 'City',
        CITY_PLACEHOLDER: 'Select a city',
        CITY_SELECT_GOVERNORATE_FIRST: 'Select a governorate first',
        CITY_LOADING: 'Loading cities...',
        CITY_EMPTY: 'No cities available for this governorate',
        CURRENCY_LABEL: 'Currency',
        CURRENCY_EGP: 'EGP',
        CURRENCY_USD: 'USD',
        BUDGET_MIN_LABEL: 'Minimum Monthly Budget',
        BUDGET_MAX_LABEL: 'Maximum Monthly Budget',
        MOVE_IN_DATE_LABEL: 'Preferred Move-in Date',
        LIFESTYLE_LABEL: 'Lifestyle Tags',
        LIFESTYLE_HINT: 'Choose tags that describe your living habits.',
        TAG_SWAPPED: 'Replaced {{removed}} with {{selected}} because they cannot be combined.',
        BIO_LABEL: 'Short Bio (optional)',
        BIO_PLACEHOLDER: 'Share a few words about your routine.',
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
        GOVERNORATE_REQUIRED: 'Please select a governorate.',
        CITY_REQUIRED: 'Please select a city.',
        BUDGET_MIN_REQUIRED: 'Minimum budget is required.',
        BUDGET_MIN_POSITIVE: 'Minimum budget must be greater than 0.',
        BUDGET_MAX_REQUIRED: 'Maximum budget is required.',
        BUDGET_MAX_POSITIVE: 'Maximum budget must be greater than 0.',
        BUDGET_DECIMALS: 'Budget can have at most 2 decimal places.',
        BUDGET_RANGE: 'Maximum budget must be greater than or equal to minimum budget.',
        MOVE_IN_REQUIRED: 'Move-in date is required.',
        MOVE_IN_PAST: 'Move-in date must be today or in the future.',
        BIO_MAX_LENGTH: 'Bio cannot exceed 500 characters.',
        CONTRADICTORY_TAGS: 'Selected lifestyle tags contain a contradictory pair.',
      },
      ACTIONS: {
        CREATE_SUBMIT: 'Create Profile',
        SAVE_CHANGES: 'Save Changes',
        SAVING: 'Saving...',
        CANCEL: 'Cancel',
        RETRY: 'Retry',
      },
      ERRORS: {
        LOCATIONS_LOAD_ERROR: 'Could not load locations. Please try again.',
        ALREADY_EXISTS: 'You already have a roommate profile. Loading your existing profile.',
        SUBMIT_ERROR: 'Could not save your roommate profile.',
      },
    },
  },
  ar: {
    ROOMMATES: {
      SECTIONS: {
        LOCATION: 'الموقع المفضل',
        BUDGET_AND_TIMING: 'الميزانية وتاريخ الانتقال',
        LIFESTYLE: 'تفضيلات نمط الحياة',
        BIO: 'نبذة عنك',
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
        CITY_EMPTY: 'لا توجد مدن متاحة',
        CURRENCY_LABEL: 'العملة',
        CURRENCY_EGP: 'جنيه مصري',
        CURRENCY_USD: 'دولار أمريكي',
        BUDGET_MIN_LABEL: 'الحد الأدنى',
        BUDGET_MAX_LABEL: 'الحد الأقصى',
        MOVE_IN_DATE_LABEL: 'تاريخ الانتقال',
        LIFESTYLE_LABEL: 'وسوم نمط الحياة',
        LIFESTYLE_HINT: 'اختر الوسوم.',
        TAG_SWAPPED: 'تم استبدال {{removed}} بـ {{selected}}.',
        BIO_LABEL: 'نبذة',
        BIO_PLACEHOLDER: 'شارك نبذة عنك.',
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
        GOVERNORATE_REQUIRED: 'يرجى اختيار المحافظة.',
        CITY_REQUIRED: 'يرجى اختيار المدينة.',
        BUDGET_MIN_REQUIRED: 'الحد الأدنى مطلوب.',
        BUDGET_MIN_POSITIVE: 'يجب أن يكون أكبر من 0.',
        BUDGET_MAX_REQUIRED: 'الحد الأقصى مطلوب.',
        BUDGET_MAX_POSITIVE: 'يجب أن يكون أكبر من 0.',
        BUDGET_DECIMALS: 'رقمان عشريان كحد أقصى.',
        BUDGET_RANGE: 'الحد الأقصى أقل من الحد الأدنى.',
        MOVE_IN_REQUIRED: 'تاريخ الانتقال مطلوب.',
        MOVE_IN_PAST: 'يجب أن يكون اليوم أو في المستقبل.',
        BIO_MAX_LENGTH: '500 حرف كحد أقصى.',
        CONTRADICTORY_TAGS: 'وسوم متعارضة.',
      },
      ACTIONS: {
        CREATE_SUBMIT: 'إنشاء الملف',
        SAVE_CHANGES: 'حفظ التغييرات',
        SAVING: 'جارٍ الحفظ...',
        CANCEL: 'إلغاء',
        RETRY: 'إعادة المحاولة',
      },
      ERRORS: {
        LOCATIONS_LOAD_ERROR: 'تعذر تحميل المواقع.',
        ALREADY_EXISTS: 'لديك ملف بالفعل.',
        SUBMIT_ERROR: 'تعذر حفظ الملف.',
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

describe('RoommateProfileFormComponent', () => {
  const govsEn: LocationOption[] = [
    { id: 1, parentId: null, type: 'GOVERNORATE', name: 'Cairo' },
    { id: 3, parentId: null, type: 'GOVERNORATE', name: 'Giza' },
  ];
  const govsAr: LocationOption[] = [
    { id: 1, parentId: null, type: 'GOVERNORATE', name: 'القاهرة' },
    { id: 3, parentId: null, type: 'GOVERNORATE', name: 'الجيزة' },
  ];
  const cairoCitiesEn: LocationOption[] = [
    { id: 4, parentId: 1, type: 'CITY', name: 'New Cairo' },
    { id: 5, parentId: 1, type: 'CITY', name: 'Nasr City' },
  ];
  const cairoCitiesAr: LocationOption[] = [
    { id: 4, parentId: 1, type: 'CITY', name: 'القاهرة الجديدة' },
    { id: 5, parentId: 1, type: 'CITY', name: 'مدينة نصر' },
  ];
  const gizaCitiesEn: LocationOption[] = [
    { id: 9, parentId: 3, type: 'CITY', name: 'Sheikh Zayed City' },
  ];

  const savedProfile: RoommateProfileResponse = {
    id: 101,
    tenantId: 42,
    cityId: 4,
    governorateId: 1,
    cityName: 'New Cairo',
    budgetMin: 5000,
    budgetMax: 8000,
    budgetCurrency: 'EGP',
    moveInDate: futureIsoDate(15),
    lifestyleTags: ['NON_SMOKER', 'QUIET'],
    bio: 'Tidy student',
    active: true,
    createdAt: '2026-12-13T10:00:00Z',
    updatedAt: '2026-12-13T10:00:00Z',
  };

  let serviceSpy: {
    getGovernorates: ReturnType<typeof vi.fn>;
    getCities: ReturnType<typeof vi.fn>;
    createProfile: ReturnType<typeof vi.fn>;
    updateMyProfile: ReturnType<typeof vi.fn>;
  };
  let langSignal: ReturnType<typeof signal<AppLang>>;

  async function setup(options?: {
    initialProfile?: RoommateProfileResponse | null;
    showCancel?: boolean;
  }): Promise<ComponentFixture<RoommateProfileFormComponent>> {
    langSignal = signal<AppLang>('en');
    serviceSpy = {
      getGovernorates: vi.fn().mockImplementation(() => of(langSignal() === 'ar' ? govsAr : govsEn)),
      getCities: vi.fn().mockImplementation((govId: number) => {
        if (govId === 1) {
          return of(langSignal() === 'ar' ? cairoCitiesAr : cairoCitiesEn);
        }
        return of(gizaCitiesEn);
      }),
      createProfile: vi.fn().mockReturnValue(of(savedProfile)),
      updateMyProfile: vi.fn().mockReturnValue(of(savedProfile)),
    };

    await TestBed.configureTestingModule({
      imports: [
        RoommateProfileFormComponent,
        TranslocoTestingModule.forRoot({
          langs: TEST_TRANSLATIONS,
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [
        { provide: RoommateProfileService, useValue: serviceSpy },
        {
          provide: LanguageService,
          useValue: { currentLang: langSignal.asReadonly() },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(RoommateProfileFormComponent);
    if (options?.initialProfile !== undefined) {
      fixture.componentRef.setInput('initialProfile', options.initialProfile);
    }
    if (options?.showCancel !== undefined) {
      fixture.componentRef.setInput('showCancel', options.showCancel);
    }
    fixture.detectChanges();
    return fixture;
  }

  function query<T extends HTMLElement>(
    fixture: ComponentFixture<RoommateProfileFormComponent>,
    testId: string,
  ): T {
    const el = fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as T | null;
    expect(el, `element [data-testid="${testId}"]`).toBeTruthy();
    return el!;
  }

  function setValue(
    fixture: ComponentFixture<RoommateProfileFormComponent>,
    testId: string,
    value: string,
  ): void {
    const el = query<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(fixture, testId);
    el.value = value;
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input'));
    el.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  function submitForm(fixture: ComponentFixture<RoommateProfileFormComponent>): void {
    const form = query<HTMLFormElement>(fixture, 'roommate-profile-form');
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('loads governorates on init, cascades cities on selection, and resets cityId while cancelling prior in-flight city calls', async () => {
    const fixture = await setup();

    expect(serviceSpy.getGovernorates).toHaveBeenCalledTimes(1);
    const citySelect = query<HTMLSelectElement>(fixture, 'roommate-city');
    expect(citySelect.disabled).toBe(true);

    const pendingCairo$ = new Subject<LocationOption[]>();
    serviceSpy.getCities.mockReturnValueOnce(pendingCairo$);

    setValue(fixture, 'roommate-governorate', '1');
    expect(serviceSpy.getCities).toHaveBeenCalledWith(1);
    expect(pendingCairo$.observed).toBe(true);

    serviceSpy.getCities.mockReturnValueOnce(of(gizaCitiesEn));
    setValue(fixture, 'roommate-governorate', '3');

    expect(pendingCairo$.observed).toBe(false);
    expect(serviceSpy.getCities).toHaveBeenCalledWith(3);
    expect(query<HTMLSelectElement>(fixture, 'roommate-city').disabled).toBe(false);
    expect(query<HTMLSelectElement>(fixture, 'roommate-city').value).toBe('');

    setValue(fixture, 'roommate-city', '9');
    expect(query<HTMLSelectElement>(fixture, 'roommate-city').value).toBe('9');

    serviceSpy.getCities.mockReturnValueOnce(of(cairoCitiesEn));
    setValue(fixture, 'roommate-governorate', '1');
    expect(query<HTMLSelectElement>(fixture, 'roommate-city').value).toBe('');
  });

  it('blocks submission and shows validation errors for missing fields, invalid budgets, >2 decimals, past date, and bio > 500 chars', async () => {
    const fixture = await setup();

    submitForm(fixture);
    expect(serviceSpy.createProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Please select a governorate.');
    expect(fixture.nativeElement.textContent).toContain('Minimum budget is required.');
    expect(fixture.nativeElement.textContent).toContain('Move-in date is required.');

    setValue(fixture, 'roommate-governorate', '1');
    setValue(fixture, 'roommate-city', '4');
    setValue(fixture, 'roommate-budget-min', '0');
    setValue(fixture, 'roommate-budget-max', '5000');
    setValue(fixture, 'roommate-move-in-date', futureIsoDate(10));
    submitForm(fixture);
    expect(serviceSpy.createProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Minimum budget must be greater than 0.');

    setValue(fixture, 'roommate-budget-min', '8000');
    setValue(fixture, 'roommate-budget-max', '5000');
    submitForm(fixture);
    expect(serviceSpy.createProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Maximum budget must be greater than or equal to minimum budget.',
    );

    setValue(fixture, 'roommate-budget-min', '5000.123');
    setValue(fixture, 'roommate-budget-max', '8000');
    submitForm(fixture);
    expect(serviceSpy.createProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Budget can have at most 2 decimal places.');

    setValue(fixture, 'roommate-budget-min', '5000');
    setValue(fixture, 'roommate-move-in-date', futureIsoDate(-1));
    submitForm(fixture);
    expect(serviceSpy.createProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Move-in date must be today or in the future.');

    setValue(fixture, 'roommate-move-in-date', futureIsoDate(5));
    setValue(fixture, 'roommate-bio', 'a'.repeat(501));
    submitForm(fixture);
    expect(serviceSpy.createProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Bio cannot exceed 500 characters.');
  });

  it('auto-swaps all 4 contradictory tag pairs and displays swap notice', async () => {
    const fixture = await setup();

    const pairs: [LifestyleTag, LifestyleTag, string, string][] = [
      ['SMOKER', 'NON_SMOKER', 'Smoker', 'Non-smoker'],
      ['PET_FRIENDLY', 'NO_PETS', 'Pet friendly', 'No pets'],
      ['EARLY_BIRD', 'NIGHT_OWL', 'Early bird', 'Night owl'],
      ['QUIET', 'SOCIAL', 'Quiet', 'Social'],
    ];

    for (const [first, second, firstLabel, secondLabel] of pairs) {
      const firstBtn = query<HTMLButtonElement>(fixture, `tag-${first}`);
      const secondBtn = query<HTMLButtonElement>(fixture, `tag-${second}`);

      firstBtn.click();
      fixture.detectChanges();
      expect(firstBtn.getAttribute('aria-pressed')).toBe('true');

      secondBtn.click();
      fixture.detectChanges();
      expect(firstBtn.getAttribute('aria-pressed')).toBe('false');
      expect(secondBtn.getAttribute('aria-pressed')).toBe('true');

      const notice = query<HTMLElement>(fixture, 'roommate-tag-swap-notice');
      expect(notice.textContent).toContain(firstLabel);
      expect(notice.textContent).toContain(secondLabel);

      secondBtn.click();
      fixture.detectChanges();
      expect(secondBtn.getAttribute('aria-pressed')).toBe('false');
      expect(
        fixture.nativeElement.querySelector('[data-testid="roommate-tag-swap-notice"]'),
      ).toBeNull();
    }
  });

  it('creates profile with trimmed bio (and blank bio normalized to null), emits saved, and handles 409 conflict', async () => {
    const fixture = await setup();
    const emittedSaved: RoommateProfileResponse[] = [];
    fixture.componentInstance.saved.subscribe((p) => emittedSaved.push(p));

    let conflictCount = 0;
    fixture.componentInstance.conflictDetected.subscribe(() => conflictCount++);

    setValue(fixture, 'roommate-governorate', '1');
    setValue(fixture, 'roommate-city', '4');
    setValue(fixture, 'roommate-currency', 'EGP');
    setValue(fixture, 'roommate-budget-min', '5000');
    setValue(fixture, 'roommate-budget-max', '8000');
    setValue(fixture, 'roommate-move-in-date', futureIsoDate(15));
    query<HTMLButtonElement>(fixture, 'tag-NON_SMOKER').click();
    fixture.detectChanges();
    setValue(fixture, 'roommate-bio', '   Tidy student   ');

    submitForm(fixture);

    const expectedCreate: UpsertRoommateProfileRequest = {
      cityId: 4,
      budgetMin: 5000,
      budgetMax: 8000,
      budgetCurrency: 'EGP',
      moveInDate: futureIsoDate(15),
      lifestyleTags: ['NON_SMOKER'],
      bio: 'Tidy student',
    };
    expect(serviceSpy.createProfile).toHaveBeenCalledWith(expectedCreate);
    expect(emittedSaved).toEqual([savedProfile]);

    setValue(fixture, 'roommate-bio', '     ');
    serviceSpy.createProfile.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { status: 409, title: 'Conflict', detail: 'Roommate profile already exists' },
          }),
      ),
    );

    submitForm(fixture);
    expect(serviceSpy.createProfile).toHaveBeenLastCalledWith({
      ...expectedCreate,
      bio: null,
    });
    expect(conflictCount).toBe(1);
    expect(query<HTMLElement>(fixture, 'roommate-form-error').textContent).toContain(
      'You already have a roommate profile.',
    );
  });

  it('pre-populates edit mode from initialProfile, submits PUT /me, and emits cancelled', async () => {
    const fixture = await setup({ initialProfile: savedProfile, showCancel: true });
    const emittedSaved: RoommateProfileResponse[] = [];
    let cancelledCount = 0;
    fixture.componentInstance.saved.subscribe((p) => emittedSaved.push(p));
    fixture.componentInstance.cancelled.subscribe(() => cancelledCount++);

    expect(serviceSpy.getCities).toHaveBeenCalledWith(1);
    expect(query<HTMLSelectElement>(fixture, 'roommate-governorate').value).toBe('1');
    expect(query<HTMLSelectElement>(fixture, 'roommate-city').value).toBe('4');
    expect(query<HTMLInputElement>(fixture, 'roommate-budget-min').value).toBe('5000');
    expect(query<HTMLInputElement>(fixture, 'roommate-budget-max').value).toBe('8000');
    expect(query<HTMLButtonElement>(fixture, 'tag-NON_SMOKER').getAttribute('aria-pressed')).toBe('true');
    expect(query<HTMLButtonElement>(fixture, 'tag-QUIET').getAttribute('aria-pressed')).toBe('true');
    expect(query<HTMLTextAreaElement>(fixture, 'roommate-bio').value).toBe('Tidy student');

    setValue(fixture, 'roommate-currency', 'USD');
    setValue(fixture, 'roommate-budget-min', '120');
    setValue(fixture, 'roommate-budget-max', '200');
    submitForm(fixture);

    expect(serviceSpy.updateMyProfile).toHaveBeenCalledWith({
      cityId: 4,
      budgetMin: 120,
      budgetMax: 200,
      budgetCurrency: 'USD',
      moveInDate: savedProfile.moveInDate,
      lifestyleTags: ['NON_SMOKER', 'QUIET'],
      bio: 'Tidy student',
    });
    expect(emittedSaved).toEqual([savedProfile]);

    const cancelWrapper = query<HTMLElement>(fixture, 'roommate-cancel');
    const cancelBtn = (cancelWrapper.querySelector('button') ?? cancelWrapper) as HTMLButtonElement;
    cancelBtn.click();
    fixture.detectChanges();
    expect(cancelledCount).toBe(1);
  });

  it('reloads governorates and selected governorate cities on language switch without wiping form state', async () => {
    const fixture = await setup();

    setValue(fixture, 'roommate-governorate', '1');
    setValue(fixture, 'roommate-city', '4');
    setValue(fixture, 'roommate-bio', 'Keep my bio intact');

    expect(serviceSpy.getGovernorates).toHaveBeenCalledTimes(1);
    expect(serviceSpy.getCities).toHaveBeenCalledTimes(1);

    langSignal.set('ar');
    fixture.detectChanges();

    expect(serviceSpy.getGovernorates).toHaveBeenCalledTimes(2);
    expect(serviceSpy.getCities).toHaveBeenCalledTimes(2);
    expect(serviceSpy.getCities).toHaveBeenLastCalledWith(1);
    expect(query<HTMLSelectElement>(fixture, 'roommate-governorate').value).toBe('1');
    expect(query<HTMLSelectElement>(fixture, 'roommate-city').value).toBe('4');
    expect(query<HTMLTextAreaElement>(fixture, 'roommate-bio').value).toBe('Keep my bio intact');
    expect(query<HTMLSelectElement>(fixture, 'roommate-governorate').textContent).toContain('القاهرة');
    expect(query<HTMLSelectElement>(fixture, 'roommate-city').textContent).toContain('القاهرة الجديدة');
  });
});
