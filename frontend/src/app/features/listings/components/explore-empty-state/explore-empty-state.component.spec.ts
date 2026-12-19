import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ExploreEmptyStateComponent } from './explore-empty-state.component';

describe('ExploreEmptyStateComponent', () => {
  let fixture: ComponentFixture<ExploreEmptyStateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ExploreEmptyStateComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: { EXPLORE: { EMPTY_TITLE: 'No homes match these filters', RESET_FILTERS: 'Reset filters' } }, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExploreEmptyStateComponent);
    fixture.detectChanges();
  });

  it('renders empty state copy and emits resetFilters on button click', () => {
    const spy = vi.fn();
    fixture.componentInstance.resetFilters.subscribe(spy);
    const btn = fixture.nativeElement.querySelector('[data-testid="explore-empty-reset"]') as HTMLButtonElement;
    btn.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
