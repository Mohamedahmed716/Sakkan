import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, tap } from 'rxjs';
import { LanguageService } from '../../../core/services/language.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import {
  RoommateConversationResponse,
  RoommateMessageResponse,
  RoommatePageResponse,
  SendRoommateMessageRequest,
} from '../models/roommate-messaging.model';

@Injectable({ providedIn: 'root' })
export class RoommateMessagingService {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly language = inject(LanguageService);
  private readonly tokenStorage = inject(TokenStorageService);

  private readonly baseUrl = '/api/roommates';
  private readonly conversationUnreadCounts = new Map<number, number>();
  private refreshing = false;

  /** Total unread roommate messages across conversations, shared with the navbar badge. */
  readonly unreadCount = signal<number>(0);

  listConversations(
    page = 0,
    size = 20,
  ): Observable<RoommatePageResponse<RoommateConversationResponse>> {
    if (!this.http) {
      return EMPTY;
    }
    const params = new HttpParams().set('page', String(page)).set('size', String(size));
    return this.http
      .get<RoommatePageResponse<RoommateConversationResponse>>(`${this.baseUrl}/conversations`, {
        params,
        headers: this.languageHeaders(),
      })
      .pipe(tap((res) => this.syncUnreadFromPage(res, page)));
  }

  listMessages(
    conversationId: number,
    page = 0,
    size = 50,
  ): Observable<RoommatePageResponse<RoommateMessageResponse>> {
    if (!this.http) {
      return EMPTY;
    }
    const params = new HttpParams().set('page', String(page)).set('size', String(size));
    return this.http.get<RoommatePageResponse<RoommateMessageResponse>>(
      `${this.baseUrl}/conversations/${conversationId}/messages`,
      {
        params,
        headers: this.languageHeaders(),
      },
    );
  }

  sendMessage(request: SendRoommateMessageRequest): Observable<RoommateMessageResponse> {
    if (!this.http) {
      return EMPTY;
    }
    return this.http.post<RoommateMessageResponse>(`${this.baseUrl}/messages`, request, {
      headers: this.languageHeaders(),
    });
  }

  markRead(conversationId: number): Observable<void> {
    if (!this.http) {
      return EMPTY;
    }
    return this.http
      .patch<void>(`${this.baseUrl}/conversations/${conversationId}/read`, null, {
        headers: this.languageHeaders(),
      })
      .pipe(
        tap(() => {
          this.conversationUnreadCounts.set(conversationId, 0);
          this.recomputeUnreadTotal();
        }),
      );
  }

  refreshUnreadCount(): void {
    if (
      !this.http ||
      !this.tokenStorage.isAuthenticated() ||
      !this.tokenStorage.hasRole('BUYER_TENANT')
    ) {
      this.resetUnreadState();
      return;
    }
    if (this.refreshing) {
      return;
    }
    this.refreshing = true;
    this.listConversations(0, 50)
      .pipe(catchError(() => EMPTY))
      .subscribe({
        complete: () => {
          this.refreshing = false;
        },
        error: () => {
          this.refreshing = false;
        },
      });
  }

  resetUnreadState(): void {
    this.conversationUnreadCounts.clear();
    this.unreadCount.set(0);
    this.refreshing = false;
  }

  private syncUnreadFromPage(
    res: RoommatePageResponse<RoommateConversationResponse>,
    page: number,
  ): void {
    if (page === 0 && res.totalPages <= 1) {
      this.conversationUnreadCounts.clear();
    }
    for (const item of res.content) {
      this.conversationUnreadCounts.set(item.id, Math.max(0, item.unreadCount));
    }
    this.recomputeUnreadTotal();
  }

  private recomputeUnreadTotal(): void {
    let total = 0;
    for (const count of this.conversationUnreadCounts.values()) {
      total += count;
    }
    this.unreadCount.set(total);
  }

  private languageHeaders(): HttpHeaders {
    return new HttpHeaders({ 'Accept-Language': this.language.currentLang() });
  }
}
