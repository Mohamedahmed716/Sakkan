import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ExploreCategoryChipsComponent } from './explore-category-chips.component';

describe('ExploreCategoryChipsComponent', () => {
  let fixture: ComponentFixture<ExploreCategoryChipsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ExploreCategoryChipsComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {}, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExploreCategoryChipsComponent);
    fixture.detectChanges();
  });

  it('marks selected category aria-pressed="true" and emits on click', () => {
    const spy = vi.fn();
    fixture.componentInstance.categorySelected.subscribe(spy);

    const allBtn = fixture.nativeElement.querySelector('[data-testid="cat-all"]') as HTMLButtonElement;
    const villaBtn = fixture.nativeElement.querySelector('[data-testid="cat-Villa"]') as HTMLButtonElement;
    expect(allBtn.getAttribute('aria-pressed')).toBe('true');
    expect(villaBtn.getAttribute('aria-pressed')).toBe('false');

    villaBtn.click();
    expect(spy).toHaveBeenCalledWith('Villa');
  });
});
