import { registerLocaleData } from '@angular/common';
import localeAr from '@angular/common/locales/ar';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { LanguageService } from '../../../core/services/language.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import {
  RoommateConversationResponse,
  RoommatePageResponse,
} from '../models/roommate-messaging.model';
import { RoommateMessagingService } from '../services/roommate-messaging.service';
import { RoommateInboxComponent } from './roommate-inbox.component';

registerLocaleData(localeAr);

describe('RoommateInboxComponent (SCRUM-357)', () => {
  let fixture: ComponentFixture<RoommateInboxComponent>;
  let unreadSignal: ReturnType<typeof signal<number>>;
  let messagingSpy: {
    listConversations: ReturnType<typeof vi.fn>;
    unreadCount: ReturnType<typeof signal<number>>;
  };
  let tokenStorage: TokenStorageService;

  const translations = {
    ROOMMATES: {
      ACTIONS: { RETRY: 'Retry' },
      SUGGESTIONS: {
        SUBNAV_PROFILE: 'My Profile',
        SUBNAV_SUGGESTIONS: 'Suggested Matches',
        SUBNAV_INBOX: 'Messages',
        PAGINATION: {
          PREVIOUS: 'Previous',
          NEXT: 'Next',
          SUMMARY: 'Page {{page}} of {{totalPages}} ({{total}} total)',
        },
      },
      INBOX: {
        TITLE: 'Messages',
        SUBTITLE: 'Conversations with compatible tenants.',
        TOTAL_UNREAD: '{{count}} unread',
        BROWSE_MATCHES: 'Browse matches',
        LOADING: 'Loading conversations...',
        LOAD_ERROR: 'Could not load your conversations.',
        EMPTY_TITLE: 'No messages yet',
        EMPTY_DESCRIPTION: 'Start a conversation from your suggested matches.',
        EMPTY_CTA: 'Find compatible roommates',
        PARTICIPANT_LABEL: 'Tenant #{{id}}',
        UNREAD_BADGE_ARIA: '{{count}} unread messages',
        YOU_PREFIX: 'You: ',
        OPEN_THREAD: 'Open',
      },
    },
  };

  function makeJwt(userId: number): string {
    const header = btoa(JSON.stringify({ alg: 'HS256' }));
    const payload = btoa(JSON.stringify({ sub: String(userId), roles: ['BUYER_TENANT'] }));
    return `${header}.${payload}.sig`;
  }

  const makePage = (
    content: RoommateConversationResponse[],
    overrides: Partial<RoommatePageResponse<RoommateConversationResponse>> = {},
  ): RoommatePageResponse<RoommateConversationResponse> => ({
    content,
    page: 0,
    size: 20,
    totalElements: content.length,
    totalPages: content.length > 0 ? 1 : 0,
    ...overrides,
  });

  beforeEach(async () => {
    localStorage.clear();
    unreadSignal = signal(0);
    messagingSpy = {
      listConversations: vi.fn(),
      unreadCount: unreadSignal,
    };

    await TestBed.configureTestingModule({
      imports: [
        RoommateInboxComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: translations, ar: translations },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        LanguageService,
        TokenStorageService,
        { provide: RoommateMessagingService, useValue: messagingSpy },
      ],
    }).compileComponents();

    tokenStorage = TestBed.inject(TokenStorageService);
    tokenStorage.saveToken(makeJwt(10));
    tokenStorage.saveRole('BUYER_TENANT');
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('shows unread counts and last message previews in the inbox list', () => {
    unreadSignal.set(3);
    messagingSpy.listConversations.mockReturnValue(
      of(
        makePage([
          {
            id: 50,
            otherParticipantId: 22,
            lastMessage: {
              id: 200,
              conversationId: 50,
              senderId: 22,
              body: 'Are you still looking in Maadi?',
              sentAt: '2026-12-17T11:30:00Z',
            },
            unreadCount: 3,
            lastMessageAt: '2026-12-17T11:30:00Z',
          },
          {
            id: 51,
            otherParticipantId: 33,
            lastMessage: {
              id: 199,
              conversationId: 51,
              senderId: 10,
              body: 'Sounds great, let us talk tomorrow.',
              sentAt: '2026-12-16T18:00:00Z',
            },
            unreadCount: 0,
            lastMessageAt: '2026-12-16T18:00:00Z',
          },
        ]),
      ),
    );

    fixture = TestBed.createComponent(RoommateInboxComponent);
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('[data-testid="inbox-conversation-item"]');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Tenant #22');
    expect(items[0].textContent).toContain('Are you still looking in Maadi?');
    expect(items[0].querySelector('[data-testid="inbox-unread-badge"]')?.textContent?.trim()).toBe('3');
    expect(items[0].getAttribute('href')).toBe('/roommates/conversations/50');

    expect(items[1].textContent).toContain('You:');
    expect(items[1].textContent).toContain('Sounds great, let us talk tomorrow.');
    expect(items[1].querySelector('[data-testid="inbox-unread-badge"]')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="inbox-total-unread"]')?.textContent,
    ).toContain('3 unread');
  });

  it('renders empty state when there are no conversations', () => {
    messagingSpy.listConversations.mockReturnValue(of(makePage([])));

    fixture = TestBed.createComponent(RoommateInboxComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="inbox-empty"]')).toBeTruthy();
    expect(
      fixture.nativeElement
        .querySelector('[data-testid="inbox-find-matches-link"]')
        ?.getAttribute('href'),
    ).toBe('/roommates/suggestions');
  });

  it('shows retryable error state when loading fails and reloads on retry', () => {
    messagingSpy.listConversations
      .mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'DB error' } })),
      )
      .mockReturnValueOnce(
        of(
          makePage([
            {
              id: 50,
              otherParticipantId: 22,
              lastMessage: {
                id: 200,
                conversationId: 50,
                senderId: 22,
                body: 'Recovered message',
                sentAt: '2026-12-17T11:30:00Z',
              },
              unreadCount: 1,
              lastMessageAt: '2026-12-17T11:30:00Z',
            },
          ]),
        ),
      );

    fixture = TestBed.createComponent(RoommateInboxComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="inbox-load-error"]')).toBeTruthy();
    fixture.nativeElement
      .querySelector('[data-testid="inbox-retry-btn"] button')
      .click();
    fixture.detectChanges();

    expect(messagingSpy.listConversations).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[data-testid="inbox-list"]')).toBeTruthy();
  });

  it('supports pagination controls when multiple pages exist', () => {
    const conv: RoommateConversationResponse = {
      id: 1,
      otherParticipantId: 2,
      lastMessage: {
        id: 10,
        conversationId: 1,
        senderId: 2,
        body: 'Hi',
        sentAt: '2026-12-17T10:00:00Z',
      },
      unreadCount: 0,
      lastMessageAt: '2026-12-17T10:00:00Z',
    };
    messagingSpy.listConversations
      .mockReturnValueOnce(of(makePage([conv], { page: 0, totalElements: 25, totalPages: 2 })))
      .mockReturnValueOnce(of(makePage([conv], { page: 1, totalElements: 25, totalPages: 2 })));

    fixture = TestBed.createComponent(RoommateInboxComponent);
    fixture.detectChanges();

    const nextBtn = fixture.nativeElement.querySelector(
      '[data-testid="inbox-next-page"]',
    ) as HTMLButtonElement;
    expect(nextBtn.disabled).toBe(false);
    nextBtn.click();
    fixture.detectChanges();

    expect(messagingSpy.listConversations).toHaveBeenLastCalledWith(1, 20);
  });
});
