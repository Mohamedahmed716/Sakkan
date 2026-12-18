import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PageResponse } from '../../properties/models/property.model';

export type ListingReportStatus = 'OPEN' | 'DISMISSED' | 'REMOVED';

export interface ListingReportResponse {
  id: number;
  propertyId: number;
  reporterId: number;
  reason: string;
  status: ListingReportStatus;
  createdAt: string;
}

export interface ReportedListingQueueItem extends ListingReportResponse {
  propertyTitle: string;
}

@Injectable({ providedIn: 'root' })
export class ReportedListingsService {
  private readonly http = inject(HttpClient);
  private readonly reportsUrl = '/api/reports';
  private readonly adminUrl = '/api/admin/reports';

  create(propertyId: number, reason: string): Observable<ListingReportResponse> {
    return this.http.post<ListingReportResponse>(this.reportsUrl, { propertyId, reason });
  }

  listOpen(page = 0, size = 20): Observable<PageResponse<ReportedListingQueueItem>> {
    const params = new HttpParams().set('status', 'OPEN').set('page', page).set('size', size);
    return this.http.get<PageResponse<ReportedListingQueueItem>>(this.adminUrl, { params });
  }

  dismiss(reportId: number): Observable<ListingReportResponse> {
    return this.http.patch<ListingReportResponse>(`${this.adminUrl}/${reportId}/dismiss`, {});
  }

  removeListing(reportId: number): Observable<ListingReportResponse> {
    return this.http.patch<ListingReportResponse>(`${this.adminUrl}/${reportId}/remove`, {});
  }
}
