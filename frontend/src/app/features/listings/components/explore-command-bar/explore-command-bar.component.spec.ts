import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { LanguageService } from '../../../../core/services/language.service';
import { ExploreCommandBarComponent } from './explore-command-bar.component';

describe('ExploreCommandBarComponent', () => {
  let fixture: ComponentFixture<ExploreCommandBarComponent>;
  let languageService: LanguageService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [
        ExploreCommandBarComponent,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              EXPLORE: {
                SORT_BY: 'Sort by',
                SORT_NEWEST: 'Newest',
                SORT_PRICE_LOW: 'Price: Low to High',
                SORT_PRICE_HIGH: 'Price: High to Low',
                SORT_LARGEST: 'Largest area',
              },
            },
            ar: {
              EXPLORE: {
                SORT_BY: 'ترتيب حسب',
                SORT_NEWEST: 'الأحدث',
                SORT_PRICE_LOW: 'السعر: من الأقل',
                SORT_PRICE_HIGH: 'السعر: من الأعلى',
                SORT_LARGEST: 'الأكبر مساحة',
              },
            },
          },
          translocoConfig: {
            availableLangs: ['en', 'ar'],
            defaultLang: 'en',
            reRenderOnLangChange: true,
          },
          preloadLangs: true,
        }),
      ],
    }).compileComponents();

    languageService = TestBed.inject(LanguageService);
    fixture = TestBed.createComponent(ExploreCommandBarComponent);
    fixture.componentRef.setInput('governorates', ['Cairo', 'Giza']);
    fixture.componentRef.setInput('districtsByGovernorate', {
      Cairo: ['Maadi', 'Zamalek'],
      Giza: ['Sheikh Zayed'],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('emits purpose change when Buy/Rent toggle is clicked', () => {
    const spy = vi.fn();
    fixture.componentInstance.purposeChange.subscribe(spy);

    const saleBtn = fixture.nativeElement.querySelector('[data-testid="purpose-sale"]') as HTMLButtonElement;
    saleBtn.click();
    expect(spy).toHaveBeenCalledWith('sale');
  });

  it('opens Location popover, keeps district disabled until governorate is chosen, and closes on Escape', () => {
    const locBtn = fixture.nativeElement.querySelector('[data-testid="location-popover-btn"]') as HTMLButtonElement;
    const locPop = fixture.nativeElement.querySelector('[data-testid="location-popover"]') as HTMLElement;
    const distSelect = fixture.nativeElement.querySelector('[data-testid="dist-select"]') as HTMLSelectElement;

    expect(locPop.classList.contains('open')).toBe(false);
    expect(distSelect.disabled).toBe(true);

    locBtn.click();
    fixture.detectChanges();
    expect(locPop.classList.contains('open')).toBe(true);
    expect(locBtn.getAttribute('aria-expanded')).toBe('true');

    fixture.componentRef.setInput('governorate', 'Cairo');
    fixture.detectChanges();
    expect(distSelect.disabled).toBe(false);
    expect(distSelect.options.length).toBe(3);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(locPop.classList.contains('open')).toBe(false);
  });

  it('strips non-numeric characters from price inputs and shows active filter badge count', () => {
    const minSpy = vi.fn();
    fixture.componentInstance.minPriceChange.subscribe(minSpy);

    const minInput = fixture.nativeElement.querySelector('[data-testid="min-price-input"]') as HTMLInputElement;
    minInput.value = '12abc34';
    minInput.dispatchEvent(new Event('input'));
    expect(minInput.value).toBe('1234');
    expect(minSpy).toHaveBeenCalledWith('1234');

    const badge = fixture.nativeElement.querySelector('[data-testid="filter-count-badge"]') as HTMLElement;
    expect(badge.classList.contains('show')).toBe(false);

    fixture.componentRef.setInput('activeFilterCount', 3);
    fixture.detectChanges();
    expect(badge.classList.contains('show')).toBe(true);
    expect(badge.textContent?.trim()).toBe('3');
  });

  it('opens Sort popover, closes Location/Price when opening Sort, selects option, shows check, and closes on outside click & Escape', () => {
    const sortSpy = vi.fn();
    fixture.componentInstance.sortChange.subscribe(sortSpy);

    const locBtn = fixture.nativeElement.querySelector('[data-testid="location-popover-btn"]') as HTMLButtonElement;
    const locPop = fixture.nativeElement.querySelector('[data-testid="location-popover"]') as HTMLElement;
    const sortBtn = fixture.nativeElement.querySelector('[data-testid="sort-popover-btn"]') as HTMLButtonElement;
    const sortPop = fixture.nativeElement.querySelector('[data-testid="sort-popover"]') as HTMLElement;
    const sortLabel = fixture.nativeElement.querySelector('[data-testid="sort-pill-label"]') as HTMLElement;

    expect(sortLabel.textContent?.trim()).toBe('Newest');

    // Only one popover open at a time
    locBtn.click();
    fixture.detectChanges();
    expect(locPop.classList.contains('open')).toBe(true);

    sortBtn.click();
    fixture.detectChanges();
    expect(locPop.classList.contains('open')).toBe(false);
    expect(sortPop.classList.contains('open')).toBe(true);
    expect(sortBtn.getAttribute('aria-expanded')).toBe('true');

    // Selecting option emits sortChange and closes popover
    const lowOpt = fixture.nativeElement.querySelector('[data-testid="sort-opt-low"]') as HTMLButtonElement;
    lowOpt.click();
    fixture.detectChanges();
    expect(sortSpy).toHaveBeenCalledWith('low');
    expect(sortPop.classList.contains('open')).toBe(false);

    // Updating input updates label and check mark
    fixture.componentRef.setInput('sort', 'low');
    fixture.detectChanges();
    expect(sortLabel.textContent?.trim()).toBe('Price: Low to High');
    expect(lowOpt.getAttribute('aria-selected')).toBe('true');
    expect(lowOpt.querySelector('[data-testid="sort-selected-check"]')).toBeTruthy();

    // Outside click closes popover
    sortBtn.click();
    fixture.detectChanges();
    expect(sortPop.classList.contains('open')).toBe(true);
    document.body.click();
    fixture.detectChanges();
    expect(sortPop.classList.contains('open')).toBe(false);

    // Escape closes popover
    sortBtn.click();
    fixture.detectChanges();
    expect(sortPop.classList.contains('open')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(sortPop.classList.contains('open')).toBe(false);
  });

  it('renders Arabic sort labels in RTL mode', () => {
    languageService.setLanguage('ar');
    fixture.detectChanges();

    const sortLabel = fixture.nativeElement.querySelector('[data-testid="sort-pill-label"]') as HTMLElement;
    expect(sortLabel.textContent?.trim()).toBe('الأحدث');
    expect(document.documentElement.dir).toBe('rtl');
  });
});
