import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ExploreCommandBarComponent } from './explore-command-bar.component';

describe('ExploreCommandBarComponent', () => {
  let fixture: ComponentFixture<ExploreCommandBarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ExploreCommandBarComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {}, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExploreCommandBarComponent);
    fixture.componentRef.setInput('governorates', ['Cairo', 'Giza']);
    fixture.componentRef.setInput('districtsByGovernorate', {
      Cairo: ['Maadi', 'Zamalek'],
      Giza: ['Sheikh Zayed'],
    });
    fixture.detectChanges();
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
    expect(distSelect.options.length).toBe(3); // Any + Maadi + Zamalek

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
});
