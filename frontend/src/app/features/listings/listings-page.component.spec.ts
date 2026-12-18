import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { ListingsPageComponent } from './listings-page.component';
import { PropertyBrowseService } from './services/property-browse.service';
import { PageResponse, PropertySummaryDto } from './models/property-browse.model';

describe('ListingsPageComponent (Explore Redesign)', () => {
  let fixture: ComponentFixture<ListingsPageComponent>;
  let browseSpy: {
    getProperties: ReturnType<typeof vi.fn>;
    getLocations: ReturnType<typeof vi.fn>;
    getPropertyTypes: ReturnType<typeof vi.fn>;
    getAmenities: ReturnType<typeof vi.fn>;
  };

  const sampleDto: PropertySummaryDto = {
    id: 1,
    title: 'Sunlit 3BR Apartment in Maadi Degla',
    description: 'Bright apartment',
    purpose: 'RENT',
    propertyTypeId: 1,
    locationId: 10,
    price: 24000,
    currency: 'EGP',
    bedrooms: 3,
    bathrooms: 2,
    areaSqm: 165,
    amenityIds: [1],
    status: 'PUBLISHED',
    createdAt: '2026-12-10T10:00:00Z',
    thumbnailUrl: '/assets/images/explore/p1.jpg',
  };

  const samplePage: PageResponse<PropertySummaryDto> = {
    content: [sampleDto],
    page: 0,
    size: 12,
    totalElements: 1,
    totalPages: 1,
  };

  beforeEach(async () => {
    localStorage.clear();
    browseSpy = {
      getProperties: vi.fn().mockReturnValue(of(samplePage)),
      getLocations: vi.fn().mockReturnValue(
        of([
          { id: 1, nameEn: 'Cairo', nameAr: 'القاهرة', type: 'GOVERNORATE', parentId: null },
          { id: 10, nameEn: 'Maadi', nameAr: 'المعادي', type: 'DISTRICT', parentId: 1 },
        ]),
      ),
      getPropertyTypes: vi
        .fn()
        .mockReturnValue(of([{ id: 1, code: 'APARTMENT', nameEn: 'Apartment', nameAr: 'شقة' }])),
      getAmenities: vi
        .fn()
        .mockReturnValue(of([{ id: 1, nameEn: 'Air conditioning', nameAr: 'تكييف' }])),
    };

    await TestBed.configureTestingModule({
      imports: [
        ListingsPageComponent,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              EXPLORE: {
                HOMES_RENT: 'Homes for rent',
                HOMES_SALE: 'Homes for sale',
                FOUND_COUNT: '{{count}} properties match your search',
                EMPTY_TITLE: 'No homes match these filters',
                ERROR_TITLE: 'Could not load properties',
                TYPES: { Apartment: 'Apartment' },
                CATS: { all: 'All', Apartment: 'Apartments' },
                AMEN: { ac: 'Air conditioning' },
                BEDS: 'Beds',
              },
            },
            ar: {},
          },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
      providers: [provideRouter([]), { provide: PropertyBrowseService, useValue: browseSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(ListingsPageComponent);
    fixture.detectChanges();
  });

  it('renders hero, command bar, and property cards from API response', () => {
    expect(browseSpy.getProperties).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[data-testid="explore-hero"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="explore-command-bar"]')).toBeTruthy();
    const cards = fixture.nativeElement.querySelectorAll('[data-testid="explore-property-card"]');
    expect(cards.length).toBe(1);
  });

  it('shows empty state when API returns zero matching listings', () => {
    browseSpy.getProperties.mockReturnValue(
      of({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 }),
    );
    fixture.componentInstance.fetchProperties();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="explore-empty-state"]')).toBeTruthy();
  });

  it('shows error banner and retries when API fails', () => {
    browseSpy.getProperties.mockReturnValueOnce(throwError(() => new Error('Network error')));
    fixture.componentInstance.fetchProperties();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="explore-error-state"]')).toBeTruthy();

    browseSpy.getProperties.mockReturnValueOnce(of(samplePage));
    const retryBtn = fixture.nativeElement.querySelector('[data-testid="explore-retry-btn"]') as HTMLButtonElement;
    retryBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="explore-error-state"]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('[data-testid="explore-property-card"]').length).toBe(1);
  });
});
