import { registerLocaleData } from '@angular/common';
import localeAr from '@angular/common/locales/ar';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { LanguageService } from '../../../core/services/language.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import {
  RoommateConversationResponse,
  RoommateMessageResponse,
  RoommatePageResponse,
} from '../models/roommate-messaging.model';
import { RoommateMessagingService } from '../services/roommate-messaging.service';
import { RoommateConversationComponent } from './roommate-conversation.component';

registerLocaleData(localeAr);

describe('RoommateConversationComponent (SCRUM-358)', () => {
  let fixture: ComponentFixture<RoommateConversationComponent>;
  let router: Router;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let messagingSpy: {
    listMessages: ReturnType<typeof vi.fn>;
    listConversations: ReturnType<typeof vi.fn>;
    sendMessage: ReturnType<typeof vi.fn>;
    markRead: ReturnType<typeof vi.fn>;
  };
  let tokenStorage: TokenStorageService;

  const translations = {
    ROOMMATES: {
      ACTIONS: { RETRY: 'Retry' },
      INBOX: { PARTICIPANT_LABEL: 'Tenant #{{id}}' },
      CONVERSATION: {
        BACK_TO_INBOX: 'Back to inbox',
        TITLE_FALLBACK: 'Conversation',
        SUBTITLE: 'Direct messages with your roommate match.',
        LOADING: 'Loading messages...',
        LOAD_OLDER: 'Load older messages',
        LOADING_OLDER: 'Loading older...',
        EMPTY: 'No messages yet. Say hello!',
        INPUT_LABEL: 'Message',
        INPUT_PLACEHOLDER: 'Write a message...',
        CHAR_COUNTER: '{{count}} / {{max}}',
        SEND_BUTTON: 'Send',
        SENDING: 'Sending...',
        VALIDATION: {
          BODY_REQUIRED: 'Enter a message before sending.',
          BODY_MAX_LENGTH: 'Message cannot exceed 2000 characters.',
        },
        ERRORS: {
          NOT_FOUND: 'Conversation not found.',
          RECIPIENT_MISSING: 'No recipient specified.',
          LOAD_ERROR: 'Could not load messages.',
          RATE_LIMITED: 'You can send at most 5 messages per minute. Please wait a moment.',
          RECIPIENT_NOT_FOUND: 'Recipient roommate profile not found.',
          INVALID_MESSAGE: 'Message could not be sent.',
          SEND_FAILED: 'Could not send message. Please try again.',
        },
      },
    },
  };

  function makeJwt(userId: number): string {
    const header = btoa(JSON.stringify({ alg: 'HS256' }));
    const payload = btoa(JSON.stringify({ sub: String(userId), roles: ['BUYER_TENANT'] }));
    return `${header}.${payload}.sig`;
  }

  const makeMessage = (
    overrides: Partial<RoommateMessageResponse> = {},
  ): RoommateMessageResponse => ({
    id: 1,
    conversationId: 50,
    senderId: 22,
    body: 'First message',
    sentAt: '2026-12-17T10:00:00Z',
    ...overrides,
  });

  const makeMessagesPage = (
    content: RoommateMessageResponse[],
    overrides: Partial<RoommatePageResponse<RoommateMessageResponse>> = {},
  ): RoommatePageResponse<RoommateMessageResponse> => ({
    content,
    page: 0,
    size: 50,
    totalElements: content.length,
    totalPages: 1,
    ...overrides,
  });

  beforeEach(async () => {
    localStorage.clear();
    paramMap$ = new BehaviorSubject(convertToParamMap({ conversationId: '50' }));
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));

    messagingSpy = {
      listMessages: vi.fn(),
      listConversations: vi.fn().mockReturnValue(
        of({
          content: [],
          page: 0,
          size: 50,
          totalElements: 0,
          totalPages: 0,
        } satisfies RoommatePageResponse<RoommateConversationResponse>),
      ),
      sendMessage: vi.fn(),
      markRead: vi.fn().mockReturnValue(of(void 0)),
    };

    await TestBed.configureTestingModule({
      imports: [
        RoommateConversationComponent,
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
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: paramMap$.asObservable(),
            queryParamMap: queryParamMap$.asObservable(),
          },
        },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    tokenStorage = TestBed.inject(TokenStorageService);
    tokenStorage.saveToken(makeJwt(10));
    tokenStorage.saveRole('BUYER_TENANT');
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('lists messages chronologically, marks conversation as read, and sends a new message', () => {
    // Backend returns newest-first
    messagingSpy.listMessages.mockReturnValue(
      of(
        makeMessagesPage([
          makeMessage({ id: 2, senderId: 10, body: 'Second reply', sentAt: '2026-12-17T10:05:00Z' }),
          makeMessage({ id: 1, senderId: 22, body: 'First hello', sentAt: '2026-12-17T10:00:00Z' }),
        ]),
      ),
    );
    messagingSpy.sendMessage.mockReturnValue(
      of(
        makeMessage({
          id: 3,
          senderId: 10,
          body: 'Third message',
          sentAt: '2026-12-17T10:10:00Z',
        }),
      ),
    );

    fixture = TestBed.createComponent(RoommateConversationComponent);
    fixture.detectChanges();

    expect(messagingSpy.markRead).toHaveBeenCalledWith(50);

    const items = fixture.nativeElement.querySelectorAll('[data-testid="conversation-message-item"]');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('First hello');
    expect(items[0].getAttribute('data-sender')).toBe('other');
    expect(items[1].textContent).toContain('Second reply');
    expect(items[1].getAttribute('data-sender')).toBe('me');

    const textarea = fixture.nativeElement.querySelector(
      '[data-testid="conversation-message-input"]',
    ) as HTMLTextAreaElement;
    textarea.value = '  Third message  ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector('[data-testid="conversation-send-btn"] button')
      .click();
    fixture.detectChanges();

    expect(messagingSpy.sendMessage).toHaveBeenCalledWith({
      recipientId: 22,
      body: 'Third message',
    });
    const updatedItems = fixture.nativeElement.querySelectorAll(
      '[data-testid="conversation-message-item"]',
    );
    expect(updatedItems.length).toBe(3);
    expect(updatedItems[2].textContent).toContain('Third message');
    expect(textarea.value).toBe('');
  });

  it('rejects blank messages without calling the API and shows 429 rate-limit feedback', () => {
    messagingSpy.listMessages.mockReturnValue(
      of(makeMessagesPage([makeMessage({ id: 1, senderId: 22, body: 'Hi there' })])),
    );
    messagingSpy.sendMessage.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            error: { detail: 'You can send at most five messages per minute' },
          }),
      ),
    );

    fixture = TestBed.createComponent(RoommateConversationComponent);
    fixture.detectChanges();

    const textarea = fixture.nativeElement.querySelector(
      '[data-testid="conversation-message-input"]',
    ) as HTMLTextAreaElement;
    textarea.value = '   ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector('[data-testid="conversation-send-btn"] button')
      .click();
    fixture.detectChanges();

    expect(messagingSpy.sendMessage).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector('[data-testid="conversation-validation-error"]')?.textContent,
    ).toContain('Enter a message before sending.');

    textarea.value = 'Sixth message';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector('[data-testid="conversation-send-btn"] button')
      .click();
    fixture.detectChanges();

    const sendError = fixture.nativeElement.querySelector('[data-testid="conversation-send-error"]');
    expect(sendError?.textContent).toContain('at most 5 messages per minute');
    expect(textarea.value).toBe('Sixth message');
  });

  it('starts a new conversation from recipientId query param and navigates after sending', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    paramMap$.next(convertToParamMap({}));
    queryParamMap$.next(convertToParamMap({ recipientId: '77', name: 'sara_m' }));
    messagingSpy.sendMessage.mockReturnValue(
      of(makeMessage({ id: 90, conversationId: 88, senderId: 10, body: 'Nice to meet you!' })),
    );

    fixture = TestBed.createComponent(RoommateConversationComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="conversation-title"]')?.textContent).toContain(
      'sara_m',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="conversation-empty"]')).toBeTruthy();

    const textarea = fixture.nativeElement.querySelector(
      '[data-testid="conversation-message-input"]',
    ) as HTMLTextAreaElement;
    textarea.value = 'Nice to meet you!';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector('[data-testid="conversation-send-btn"] button')
      .click();
    fixture.detectChanges();

    expect(messagingSpy.sendMessage).toHaveBeenCalledWith({
      recipientId: 77,
      body: 'Nice to meet you!',
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/roommates/conversations', 88], {
      replaceUrl: true,
      state: { otherParticipantId: 77, displayName: 'sara_m' },
    });
  });

  it('loads older messages when pagination has another page', () => {
    messagingSpy.listMessages
      .mockReturnValueOnce(
        of(
          makeMessagesPage([makeMessage({ id: 2, senderId: 22, body: 'Newer' })], {
            page: 0,
            totalElements: 2,
            totalPages: 2,
          }),
        ),
      )
      .mockReturnValueOnce(
        of(
          makeMessagesPage([makeMessage({ id: 1, senderId: 22, body: 'Older' })], {
            page: 1,
            totalElements: 2,
            totalPages: 2,
          }),
        ),
      );

    fixture = TestBed.createComponent(RoommateConversationComponent);
    fixture.detectChanges();

    const loadOlderBtn = fixture.nativeElement.querySelector(
      '[data-testid="conversation-load-older"]',
    ) as HTMLButtonElement;
    expect(loadOlderBtn).toBeTruthy();
    loadOlderBtn.click();
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('[data-testid="conversation-message-item"]');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Older');
    expect(items[1].textContent).toContain('Newer');
  });
});
