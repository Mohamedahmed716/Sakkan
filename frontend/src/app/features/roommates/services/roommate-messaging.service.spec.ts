import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { LanguageService } from '../../../core/services/language.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import {
  RoommateConversationResponse,
  RoommateMessageResponse,
  RoommatePageResponse,
} from '../models/roommate-messaging.model';
import { RoommateMessagingService } from './roommate-messaging.service';

describe('RoommateMessagingService (SCRUM-356)', () => {
  let service: RoommateMessagingService;
  let httpMock: HttpTestingController;
  let languageService: LanguageService;
  let tokenStorage: TokenStorageService;

  const sampleMessage = (
    overrides: Partial<RoommateMessageResponse> = {},
  ): RoommateMessageResponse => ({
    id: 101,
    conversationId: 10,
    senderId: 22,
    body: 'Hello roommate!',
    sentAt: '2026-12-17T12:00:00Z',
    ...overrides,
  });

  const sampleConversation = (
    overrides: Partial<RoommateConversationResponse> = {},
  ): RoommateConversationResponse => ({
    id: 10,
    otherParticipantId: 22,
    lastMessage: sampleMessage(),
    unreadCount: 2,
    lastMessageAt: '2026-12-17T12:00:00Z',
    ...overrides,
  });

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {}, ar: {} },
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        LanguageService,
        TokenStorageService,
      ],
    });

    service = TestBed.inject(RoommateMessagingService);
    httpMock = TestBed.inject(HttpTestingController);
    languageService = TestBed.inject(LanguageService);
    tokenStorage = TestBed.inject(TokenStorageService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('lists paginated conversations and updates shared unreadCount signal', () => {
    const page: RoommatePageResponse<RoommateConversationResponse> = {
      content: [
        sampleConversation({ id: 10, unreadCount: 2 }),
        sampleConversation({ id: 11, otherParticipantId: 33, unreadCount: 3 }),
      ],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
    };

    let received: RoommatePageResponse<RoommateConversationResponse> | undefined;
    service.listConversations(0, 20).subscribe((res) => (received = res));

    const req = httpMock.expectOne('/api/roommates/conversations?page=0&size=20');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept-Language')).toBe('en');
    req.flush(page);

    expect(received?.content.length).toBe(2);
    expect(service.unreadCount()).toBe(5);
  });

  it('lists conversation messages and sends a new message with current Accept-Language', () => {
    languageService.setLanguage('ar');

    let msgPage: RoommatePageResponse<RoommateMessageResponse> | undefined;
    service.listMessages(10, 1, 50).subscribe((res) => (msgPage = res));

    const getReq = httpMock.expectOne('/api/roommates/conversations/10/messages?page=1&size=50');
    expect(getReq.request.method).toBe('GET');
    expect(getReq.request.headers.get('Accept-Language')).toBe('ar');
    getReq.flush({
      content: [sampleMessage()],
      page: 1,
      size: 50,
      totalElements: 51,
      totalPages: 2,
    });
    expect(msgPage?.content[0].body).toBe('Hello roommate!');

    let sent: RoommateMessageResponse | undefined;
    service.sendMessage({ recipientId: 22, body: 'Salam!' }).subscribe((res) => (sent = res));

    const postReq = httpMock.expectOne('/api/roommates/messages');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ recipientId: 22, body: 'Salam!' });
    expect(postReq.request.headers.get('Accept-Language')).toBe('ar');
    postReq.flush(sampleMessage({ id: 102, senderId: 10, body: 'Salam!' }));
    expect(sent?.id).toBe(102);
  });

  it('marks conversation as read and decrements shared unreadCount immediately', () => {
    service.listConversations(0, 20).subscribe();
    httpMock.expectOne('/api/roommates/conversations?page=0&size=20').flush({
      content: [
        sampleConversation({ id: 10, unreadCount: 2 }),
        sampleConversation({ id: 11, unreadCount: 1 }),
      ],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
    });
    expect(service.unreadCount()).toBe(3);

    service.markRead(10).subscribe();
    const patchReq = httpMock.expectOne('/api/roommates/conversations/10/read');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.unreadCount()).toBe(1);
  });

  it('refreshes unread count only for authenticated BUYER_TENANT and resets when signed out', () => {
    service.refreshUnreadCount();
    httpMock.expectNone('/api/roommates/conversations?page=0&size=50');
    expect(service.unreadCount()).toBe(0);

    tokenStorage.saveToken('owner-jwt');
    tokenStorage.saveRole('OWNER');
    service.refreshUnreadCount();
    httpMock.expectNone('/api/roommates/conversations?page=0&size=50');
    expect(service.unreadCount()).toBe(0);

    tokenStorage.saveToken('tenant-jwt');
    tokenStorage.saveRole('BUYER_TENANT');
    service.refreshUnreadCount();
    const req = httpMock.expectOne('/api/roommates/conversations?page=0&size=50');
    req.flush({
      content: [sampleConversation({ id: 10, unreadCount: 4 })],
      page: 0,
      size: 50,
      totalElements: 1,
      totalPages: 1,
    });
    expect(service.unreadCount()).toBe(4);

    tokenStorage.clear();
    service.refreshUnreadCount();
    expect(service.unreadCount()).toBe(0);
  });
});
