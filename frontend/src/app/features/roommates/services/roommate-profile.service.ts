import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LanguageService } from '../../../core/services/language.service';
import {
  LocationOption,
  RoommateProfileResponse,
  UpsertRoommateProfileRequest,
} from '../models/roommate.model';

@Injectable({ providedIn: 'root' })
export class RoommateProfileService {
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);

  private readonly profileBaseUrl = '/api/roommates/profile';
  private readonly locationsBaseUrl = '/api/locations';

  getGovernorates(): Observable<LocationOption[]> {
    return this.http.get<LocationOption[]>(`${this.locationsBaseUrl}/governorates`, {
      headers: this.languageHeaders(),
    });
  }

  getCities(governorateId: number): Observable<LocationOption[]> {
    const params = new HttpParams().set('parentId', String(governorateId));
    return this.http.get<LocationOption[]>(`${this.locationsBaseUrl}/cities`, {
      params,
      headers: this.languageHeaders(),
    });
  }

  getMyProfile(): Observable<RoommateProfileResponse> {
    return this.http.get<RoommateProfileResponse>(`${this.profileBaseUrl}/me`, {
      headers: this.languageHeaders(),
    });
  }

  createProfile(request: UpsertRoommateProfileRequest): Observable<RoommateProfileResponse> {
    return this.http.post<RoommateProfileResponse>(this.profileBaseUrl, request, {
      headers: this.languageHeaders(),
    });
  }

  updateMyProfile(request: UpsertRoommateProfileRequest): Observable<RoommateProfileResponse> {
    return this.http.put<RoommateProfileResponse>(`${this.profileBaseUrl}/me`, request, {
      headers: this.languageHeaders(),
    });
  }

  private languageHeaders(): HttpHeaders {
    return new HttpHeaders({ 'Accept-Language': this.language.currentLang() });
  }
}
