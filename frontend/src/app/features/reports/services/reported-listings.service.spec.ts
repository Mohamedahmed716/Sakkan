import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReportedListingsService } from './reported-listings.service';

describe('ReportedListingsService', () => {
  let service: ReportedListingsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ReportedListingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('submits a listing report with its reason', () => {
    service.create(42, 'Misleading listing details').subscribe();
    const request = http.expectOne('/api/reports');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ propertyId: 42, reason: 'Misleading listing details' });
    request.flush({ id: 9, propertyId: 42, reporterId: 3, reason: 'Misleading listing details', status: 'OPEN', createdAt: 'now' });
  });

  it('loads only open reports by default with pagination', () => {
    service.listOpen(2, 10).subscribe();
    const request = http.expectOne('/api/admin/reports?status=OPEN&page=2&size=10');
    expect(request.request.method).toBe('GET');
    request.flush({ content: [], page: 2, size: 10, totalElements: 0, totalPages: 0 });
  });

  it('supports dismissing a report and removing its listing', () => {
    service.dismiss(9).subscribe();
    const dismiss = http.expectOne('/api/admin/reports/9/dismiss');
    expect(dismiss.request.method).toBe('PATCH');
    dismiss.flush({});

    service.removeListing(10).subscribe();
    const remove = http.expectOne('/api/admin/reports/10/remove');
    expect(remove.request.method).toBe('PATCH');
    remove.flush({});
  });
});
