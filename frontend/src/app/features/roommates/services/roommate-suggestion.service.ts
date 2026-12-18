import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LanguageService } from '../../../core/services/language.service';
import {
  RoommateProfileResponse,
  RoommateSuggestionPageResponse,
  RoommateSuggestionQuery,
  UpdateRoommateActiveRequest,
} from '../models/roommate-suggestion.model';

@Injectable({ providedIn: 'root' })
export class RoommateSuggestionService {
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);

  private readonly suggestionsUrl = '/api/roommates/suggestions';
  private readonly profileActiveUrl = '/api/roommates/profile/me/active';

  getSuggestions(
    query: RoommateSuggestionQuery = {},
  ): Observable<RoommateSuggestionPageResponse> {
    let params = new HttpParams();
    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }
    if (query.size !== undefined) {
      params = params.set('size', String(query.size));
    }
    if (query.scope !== undefined) {
      params = params.set('scope', query.scope);
    }
    if (query.minScore !== undefined) {
      params = params.set('minScore', String(query.minScore));
    }

    return this.http.get<RoommateSuggestionPageResponse>(this.suggestionsUrl, {
      params,
      headers: this.languageHeaders(),
    });
  }

  setActive(active: boolean): Observable<RoommateProfileResponse> {
    const body: UpdateRoommateActiveRequest = { active };
    return this.http.patch<RoommateProfileResponse>(this.profileActiveUrl, body, {
      headers: this.languageHeaders(),
    });
  }

  private languageHeaders(): HttpHeaders {
    return new HttpHeaders({ 'Accept-Language': this.language.currentLang() });
  }
}
