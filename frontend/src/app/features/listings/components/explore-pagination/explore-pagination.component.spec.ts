import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ExplorePaginationComponent } from './explore-pagination.component';

describe('ExplorePaginationComponent', () => {
  let fixture: ComponentFixture<ExplorePaginationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ExplorePaginationComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {}, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExplorePaginationComponent);
    fixture.componentRef.setInput('currentPage', 0);
    fixture.componentRef.setInput('totalPages', 3);
    fixture.detectChanges();
  });

  it('marks current page aria-current="page" and emits pageChange on next click', () => {
    const spy = vi.fn();
    fixture.componentInstance.pageChange.subscribe(spy);

    const page1 = fixture.nativeElement.querySelector('[data-testid="pager-page-1"]') as HTMLButtonElement;
    const prev = fixture.nativeElement.querySelector('[data-testid="pager-prev"]') as HTMLButtonElement;
    const next = fixture.nativeElement.querySelector('[data-testid="pager-next"]') as HTMLButtonElement;

    expect(page1.getAttribute('aria-current')).toBe('page');
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    next.click();
    expect(spy).toHaveBeenCalledWith(1);
  });
});
