import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReviewService } from './review.service';

describe('ReviewService', () => {
  let service: ReviewService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ReviewService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReviewService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('submits a viewing review with the agreed API payload', () => {
    service.createForViewing({ viewingId: 44, rating: 5, comment: 'Helpful agent' }).subscribe();

    const request = http.expectOne('/api/reviews');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ viewingId: 44, rating: 5, comment: 'Helpful agent' });
    request.flush({ id: 1, viewingId: 44, rating: 5 });
  });

  it('loads viewing IDs already reviewed by the signed-in tenant', () => {
    service.getMyReviewedViewingIds().subscribe((ids) => expect(ids).toEqual([44, 45]));

    const request = http.expectOne('/api/reviews/my/viewings');
    expect(request.request.method).toBe('GET');
    request.flush([44, 45]);
  });
});
