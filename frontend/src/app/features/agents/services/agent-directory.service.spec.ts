import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AgentDirectoryService } from './agent-directory.service';

describe('AgentDirectoryService', () => {
  let service: AgentDirectoryService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), AgentDirectoryService],
    });
    service = TestBed.inject(AgentDirectoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests GET /api/agents with minRating, sort, page, and size', () => {
    const payload = {
      content: [
        { id: 1, username: 'agent_one', phone: '+201012345678', averageRating: 4.8, reviewCount: 5 },
      ],
      page: 1,
      size: 6,
      totalElements: 7,
      totalPages: 2,
    };

    service
      .listAgents({ minRating: 4, sort: 'rating,desc', page: 1, size: 6 })
      .subscribe((res) => {
        expect(res).toEqual(payload);
      });

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/agents' &&
        r.params.get('minRating') === '4' &&
        r.params.get('sort') === 'rating,desc' &&
        r.params.get('page') === '1' &&
        r.params.get('size') === '6',
    );
    expect(req.request.method).toBe('GET');
    req.flush(payload);
  });

  it('omits minRating when null', () => {
    service.listAgents({ minRating: null, sort: 'reviews,desc', page: 0, size: 12 }).subscribe();

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/agents' &&
        !r.params.has('minRating') &&
        r.params.get('sort') === 'reviews,desc' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '12',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 });
  });

  it('requests GET /api/agents/:id with page and size', () => {
    const profile = {
      id: 7,
      username: 'agent_karim',
      phone: null,
      averageRating: 4.5,
      reviewCount: 2,
      reviews: { content: [], page: 2, size: 5, totalElements: 12, totalPages: 3 },
    };

    service.getAgentProfile(7, 2, 5).subscribe((res) => {
      expect(res).toEqual(profile);
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/agents/7' && r.params.get('page') === '2' && r.params.get('size') === '5',
    );
    expect(req.request.method).toBe('GET');
    req.flush(profile);
  });
});
