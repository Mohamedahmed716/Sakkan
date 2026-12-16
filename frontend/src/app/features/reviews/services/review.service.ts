import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateViewingReviewPayload, Review } from '../models/review.model';

@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly http = inject(HttpClient);

  createForViewing(payload: CreateViewingReviewPayload): Observable<Review> {
    const comment = payload.comment?.trim();
    return this.http.post<Review>('/api/reviews', {
      viewingId: payload.viewingId,
      rating: payload.rating,
      ...(comment ? { comment } : {}),
    });
  }

  getMyReviewedViewingIds(): Observable<number[]> {
    return this.http.get<number[]>('/api/reviews/my/viewings');
  }
}
