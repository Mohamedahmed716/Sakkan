import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AgentDirectoryItem,
  AgentDirectoryQuery,
  AgentProfile,
  PageResponse,
} from '../models/agent.model';

@Injectable({
  providedIn: 'root',
})
export class AgentDirectoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/agents';

  listAgents(query?: AgentDirectoryQuery): Observable<PageResponse<AgentDirectoryItem>> {
    let params = new HttpParams();
    if (query?.minRating != null) {
      params = params.set('minRating', String(query.minRating));
    }
    if (query?.sort) {
      params = params.set('sort', query.sort);
    }
    if (query?.page != null) {
      params = params.set('page', String(query.page));
    }
    if (query?.size != null) {
      params = params.set('size', String(query.size));
    }
    return this.http.get<PageResponse<AgentDirectoryItem>>(this.baseUrl, { params });
  }

  getAgentProfile(id: number, page = 0, size = 10): Observable<AgentProfile> {
    const params = new HttpParams().set('page', String(page)).set('size', String(size));
    return this.http.get<AgentProfile>(`${this.baseUrl}/${id}`, { params });
  }
}
