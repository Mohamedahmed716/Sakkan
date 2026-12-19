import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ExploreFiltersDrawerComponent } from './explore-filters-drawer.component';

describe('ExploreFiltersDrawerComponent', () => {
  let fixture: ComponentFixture<ExploreFiltersDrawerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ExploreFiltersDrawerComponent,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              EXPLORE: {
                ALL_FILTERS: 'All Filters',
                SHOW_HOMES: 'Show {{count}} homes',
                CLEAR_ALL: 'Clear all',
                ANY_BEDS: 'Any',
                TYPES: { Apartment: 'Apartment', Villa: 'Villa' },
                AMEN: { ac: 'Air conditioning' },
              },
            },
            ar: {},
          },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExploreFiltersDrawerComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('matchingCount', 7);
    fixture.detectChanges();
  });

  it('displays matching count in Show N homes CTA and emits cleared/closed events', () => {
    const clearSpy = vi.fn();
    const closeSpy = vi.fn();
    fixture.componentInstance.cleared.subscribe(clearSpy);
    fixture.componentInstance.closed.subscribe(closeSpy);

    const applyBtn = fixture.nativeElement.querySelector('[data-testid="drawer-apply-btn"]') as HTMLButtonElement;
    expect(applyBtn.textContent?.trim()).toContain('Show 7 homes');

    const clearBtn = fixture.nativeElement.querySelector('[data-testid="drawer-clear-all"]') as HTMLButtonElement;
    clearBtn.click();
    expect(clearSpy).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('moves focus into drawer on open and restores focus on close', async () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();
    await Promise.resolve();

    trigger.focus();
    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();
    await Promise.resolve();

    const closeBtn = fixture.nativeElement.querySelector('[data-testid="close-filters-btn"]') as HTMLButtonElement;
    expect(document.activeElement).toBe(closeBtn);

    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();
    await Promise.resolve();
    expect(document.activeElement).toBe(trigger);

    trigger.remove();
  });
});
