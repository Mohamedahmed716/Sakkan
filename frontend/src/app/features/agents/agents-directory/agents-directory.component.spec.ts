import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { AgentDirectoryService } from '../services/agent-directory.service';
import { AgentsDirectoryComponent } from './agents-directory.component';

const EN_AGENTS = {
  AGENTS: {
    REVIEW_COUNT: '{{count}} reviews',
    VIEW_PROFILE: 'View profile',
    DIRECTORY: {
      TITLE: 'Agents directory',
      SUBTITLE: 'Browse verified agents',
      MIN_RATING_LABEL: 'Minimum rating',
      MIN_RATING_ALL: 'All ratings',
      MIN_RATING_4: '4.0+ stars',
      MIN_RATING_3: '3.0+ stars',
      MIN_RATING_2: '2.0+ stars',
      MIN_RATING_1: '1.0+ stars',
      SORT_LABEL: 'Sort by',
      SORT_RATING_DESC: 'Highest rated',
      SORT_RATING_ASC: 'Lowest rated',
      SORT_REVIEWS_DESC: 'Most reviewed',
      LOADING: 'Loading agents...',
      LOAD_ERROR: 'Could not load agents.',
    },
    EMPTY: {
      TITLE: 'No agents available yet',
      SUBTITLE: 'Enabled agent profiles will appear here.',
      FILTERED_TITLE: 'No agents match this rating filter',
      FILTERED_SUBTITLE: 'Try clearing your filters.',
      CLEAR_FILTERS: 'Clear filters',
    },
    PAGINATION: {
      PREVIOUS: 'Previous',
      NEXT: 'Next',
      SUMMARY: 'Page {{page}} of {{totalPages}} ({{total}} total)',
    },
  },
};

describe('AgentsDirectoryComponent', () => {
  let fixture: ComponentFixture<AgentsDirectoryComponent>;
  let agentServiceSpy: { listAgents: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    agentServiceSpy = {
      listAgents: vi.fn().mockReturnValue(
        of({
          content: [
            {
              id: 7,
              username: 'agent_alpha',
              phone: '+201012345678',
              averageRating: 4.9,
              reviewCount: 11,
            },
            {
              id: 8,
              username: 'agent_beta',
              phone: null,
              averageRating: 4.25,
              reviewCount: 4,
            },
          ],
          page: 0,
          size: 12,
          totalElements: 14,
          totalPages: 2,
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [
        AgentsDirectoryComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: EN_AGENTS, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([]), { provide: AgentDirectoryService, useValue: agentServiceSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(AgentsDirectoryComponent);
    fixture.detectChanges();
  });

  it('loads and renders agents sorted by rating descending by default', () => {
    expect(agentServiceSpy.listAgents).toHaveBeenCalledWith({
      minRating: null,
      sort: 'rating,desc',
      page: 0,
      size: 12,
    });
    const cards = fixture.nativeElement.querySelectorAll('[data-testid="agent-card"]');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('agent_alpha');
    expect(cards[0].textContent).toContain('4.90');
    expect(cards[0].textContent).toContain('11 reviews');
    const link = cards[0].querySelector('[data-testid="agent-card-link"]') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/agents/7');
  });

  it('resets page to 0 and reloads when sort or minRating changes', () => {
    const nextBtn = fixture.nativeElement.querySelector(
      '[data-testid="agents-next-btn"]',
    ) as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();
    expect(agentServiceSpy.listAgents).toHaveBeenLastCalledWith({
      minRating: null,
      sort: 'rating,desc',
      page: 1,
      size: 12,
    });

    const sortSelect = fixture.nativeElement.querySelector(
      '[data-testid="agents-sort-select"]',
    ) as HTMLSelectElement;
    sortSelect.value = 'reviews,desc';
    sortSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(agentServiceSpy.listAgents).toHaveBeenLastCalledWith({
      minRating: null,
      sort: 'reviews,desc',
      page: 0,
      size: 12,
    });

    const minRatingSelect = fixture.nativeElement.querySelector(
      '[data-testid="agents-min-rating-select"]',
    ) as HTMLSelectElement;
    minRatingSelect.value = '4';
    minRatingSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(agentServiceSpy.listAgents).toHaveBeenLastCalledWith({
      minRating: 4,
      sort: 'reviews,desc',
      page: 0,
      size: 12,
    });
  });

  it('disables pagination buttons at boundaries and navigates pages', () => {
    const prevBtn = fixture.nativeElement.querySelector(
      '[data-testid="agents-prev-btn"]',
    ) as HTMLButtonElement;
    const nextBtn = fixture.nativeElement.querySelector(
      '[data-testid="agents-next-btn"]',
    ) as HTMLButtonElement;

    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    agentServiceSpy.listAgents.mockReturnValueOnce(
      of({
        content: [
          { id: 9, username: 'agent_gamma', phone: null, averageRating: 0, reviewCount: 0 },
        ],
        page: 1,
        size: 12,
        totalElements: 13,
        totalPages: 2,
      }),
    );
    nextBtn.click();
    fixture.detectChanges();

    const updatedPrev = fixture.nativeElement.querySelector(
      '[data-testid="agents-prev-btn"]',
    ) as HTMLButtonElement;
    const updatedNext = fixture.nativeElement.querySelector(
      '[data-testid="agents-next-btn"]',
    ) as HTMLButtonElement;
    expect(updatedPrev.disabled).toBe(false);
    expect(updatedNext.disabled).toBe(true);
  });

  it('shows unfiltered empty state and filtered empty state with clear-filters button', () => {
    agentServiceSpy.listAgents.mockReturnValue(
      of({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 }),
    );
    fixture.componentInstance.loadAgents();
    fixture.detectChanges();

    const emptyBox = fixture.nativeElement.querySelector('[data-testid="agents-empty"]');
    expect(emptyBox.textContent).toContain('No agents available yet');
    expect(fixture.nativeElement.querySelector('[data-testid="agents-clear-filters-btn"]')).toBeNull();

    const minRatingSelect = fixture.nativeElement.querySelector(
      '[data-testid="agents-min-rating-select"]',
    ) as HTMLSelectElement;
    minRatingSelect.value = '4';
    minRatingSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(emptyBox.textContent).toContain('No agents match this rating filter');
    const clearBtn = fixture.nativeElement.querySelector(
      '[data-testid="agents-clear-filters-btn"]',
    ) as HTMLButtonElement;
    expect(clearBtn).toBeTruthy();

    agentServiceSpy.listAgents.mockReturnValueOnce(
      of({
        content: [{ id: 7, username: 'agent_alpha', phone: null, averageRating: 4.9, reviewCount: 11 }],
        page: 0,
        size: 12,
        totalElements: 1,
        totalPages: 1,
      }),
    );
    clearBtn.click();
    fixture.detectChanges();

    expect(agentServiceSpy.listAgents).toHaveBeenLastCalledWith({
      minRating: null,
      sort: 'rating,desc',
      page: 0,
      size: 12,
    });
    expect(fixture.nativeElement.querySelectorAll('[data-testid="agent-card"]').length).toBe(1);
  });

  it('shows error alert when loading directory fails', () => {
    agentServiceSpy.listAgents.mockReturnValueOnce(throwError(() => new Error('network error')));
    fixture.componentInstance.loadAgents();
    fixture.detectChanges();

    const errorEl = fixture.nativeElement.querySelector('[data-testid="agents-error"]');
    expect(errorEl).toBeTruthy();
    expect(errorEl.textContent).toContain('Could not load agents.');
  });
});
