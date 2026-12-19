import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { EXPLORE_MOCK_PROPERTIES } from '../../models/explore-properties.mock';
import { ExplorePropertyCardComponent } from './explore-property-card.component';

describe('ExplorePropertyCardComponent', () => {
  let fixture: ComponentFixture<ExplorePropertyCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ExplorePropertyCardComponent,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              EXPLORE: {
                FOR_RENT: 'For Rent',
                FOR_SALE: 'For Sale',
                FEATURED: 'Featured',
                PER_MONTH: '/ month',
                VERIFIED_LISTING: 'Verified listing',
                TYPES: { Apartment: 'Apartment', Villa: 'Villa' },
              },
            },
            ar: {},
          },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ExplorePropertyCardComponent);
  });

  it('renders / month for rent listings, omits it for sale, and shows Featured badge only when featured', () => {
    fixture.componentRef.setInput('property', EXPLORE_MOCK_PROPERTIES[0]); // rent, not featured
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="card-per-month"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="card-featured-tag"]')).toBeNull();

    fixture.componentRef.setInput('property', EXPLORE_MOCK_PROPERTIES[1]); // sale, featured
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="card-per-month"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="card-featured-tag"]')).toBeTruthy();
  });

  it('toggles favorite aria-pressed and renders fallback when image is missing', () => {
    const spy = vi.fn();
    fixture.componentInstance.favoriteToggled.subscribe(spy);
    fixture.componentRef.setInput('property', { ...EXPLORE_MOCK_PROPERTIES[0], imageUrl: null });
    fixture.componentRef.setInput('isFavorite', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="card-image-fallback"]')).toBeTruthy();
    const favBtn = fixture.nativeElement.querySelector('[data-testid="card-favorite-btn"]') as HTMLButtonElement;
    expect(favBtn.getAttribute('aria-pressed')).toBe('true');

    favBtn.click();
    expect(spy).toHaveBeenCalledWith(1);
  });
});
