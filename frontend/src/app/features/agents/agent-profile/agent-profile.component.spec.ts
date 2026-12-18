import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { AgentDirectoryService } from '../services/agent-directory.service';
import { AgentProfileComponent } from './agent-profile.component';

const EN_PROFILE = {
  AGENTS: {
    REVIEW_COUNT: '{{count}} reviews',
    PAGINATION: {
      PREVIOUS: 'Previous',
      NEXT: 'Next',
      SUMMARY: 'Page {{page}} of {{totalPages}} ({{total}} total)',
    },
    PROFILE: {
      BACK_TO_DIRECTORY: 'Back to agents directory',
      LOADING: 'Loading agent profile...',
      NOT_FOUND_TITLE: 'Agent profile not found',
      NOT_FOUND_SUBTITLE: 'Profile unavailable.',
      LOAD_ERROR: 'Could not load profile.',
      REVIEWS_HEADING: 'Reviews',
      NO_REVIEWS_TITLE: 'No reviews yet',
      NO_REVIEWS_SUBTITLE: 'Completed viewings reviewed by tenants will appear here.',
    },
  },
};

describe('AgentProfileComponent', () => {
  let fixture: ComponentFixture<AgentProfileComponent>;
  let paramMap$: BehaviorSubject<ParamMap>;
  let agentServiceSpy: { getAgentProfile: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    paramMap$ = new BehaviorSubject<ParamMap>(convertToParamMap({ id: '7' }));
    agentServiceSpy = {
      getAgentProfile: vi.fn().mockReturnValue(
        of({
          id: 7,
          username: 'agent_karim',
          phone: '+201012345678',
          averageRating: 4.5,
          reviewCount: 12,
          reviews: {
            content: [
              {
                id: 101,
                reviewerId: 22,
                reviewerName: 'nadia',
                rating: 5,
                comment: 'Very helpful and punctual.',
                createdAt: '2026-12-10T10:00:00Z',
              },
            ],
            page: 0,
            size: 10,
            totalElements: 12,
            totalPages: 2,
          },
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [
        AgentProfileComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: EN_PROFILE, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: AgentDirectoryService, useValue: agentServiceSpy },
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$.asObservable() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AgentProfileComponent);
    fixture.detectChanges();
  });

  it('renders rating summary, contact phone, and paginated reviews', () => {
    expect(agentServiceSpy.getAgentProfile).toHaveBeenCalledWith(7, 0, 10);
    expect(
      fixture.nativeElement.querySelector('[data-testid="agent-profile-username"]').textContent,
    ).toContain('agent_karim');
    expect(
      fixture.nativeElement.querySelector('[data-testid="agent-profile-rating"]').textContent,
    ).toContain('4.50');
    expect(
      fixture.nativeElement.querySelector('[data-testid="agent-profile-review-count"]').textContent,
    ).toContain('12 reviews');
    expect(
      fixture.nativeElement.querySelector('[data-testid="agent-profile-phone"]').textContent,
    ).toContain('+201012345678');

    const reviewCards = fixture.nativeElement.querySelectorAll('[data-testid="agent-review-card"]');
    expect(reviewCards.length).toBe(1);
    expect(reviewCards[0].textContent).toContain('nadia');
    expect(reviewCards[0].textContent).toContain('Very helpful and punctual.');
  });

  it('paginates reviews on next and previous click', () => {
    agentServiceSpy.getAgentProfile.mockReturnValueOnce(
      of({
        id: 7,
        username: 'agent_karim',
        phone: '+201012345678',
        averageRating: 4.5,
        reviewCount: 12,
        reviews: {
          content: [
            {
              id: 99,
              reviewerId: 23,
              reviewerName: 'omar',
              rating: 4,
              comment: 'Good communication.',
              createdAt: '2026-12-01T10:00:00Z',
            },
          ],
          page: 1,
          size: 10,
          totalElements: 12,
          totalPages: 2,
        },
      }),
    );

    const nextBtn = fixture.nativeElement.querySelector(
      '[data-testid="agent-reviews-next-btn"]',
    ) as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();

    expect(agentServiceSpy.getAgentProfile).toHaveBeenLastCalledWith(7, 1, 10);
    expect(fixture.nativeElement.querySelector('[data-testid="agent-review-card"]').textContent).toContain(
      'omar',
    );
  });

  it('shows empty reviews state and zero rating when agent has no reviews', () => {
    agentServiceSpy.getAgentProfile.mockReturnValueOnce(
      of({
        id: 8,
        username: 'new_agent',
        phone: null,
        averageRating: 0,
        reviewCount: 0,
        reviews: { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 },
      }),
    );
    paramMap$.next(convertToParamMap({ id: '8' }));
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="agent-profile-rating"]').textContent,
    ).toContain('0.00');
    const emptyEl = fixture.nativeElement.querySelector('[data-testid="agent-reviews-empty"]');
    expect(emptyEl).toBeTruthy();
    expect(emptyEl.textContent).toContain('No reviews yet');
  });

  it('shows not-found state on 404 and skips API call on non-numeric id', () => {
    agentServiceSpy.getAgentProfile.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    paramMap$.next(convertToParamMap({ id: '404' }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="agent-profile-not-found"]')).toBeTruthy();

    agentServiceSpy.getAgentProfile.mockClear();
    paramMap$.next(convertToParamMap({ id: 'abc' }));
    fixture.detectChanges();

    expect(agentServiceSpy.getAgentProfile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[data-testid="agent-profile-not-found"]')).toBeTruthy();
  });
});
