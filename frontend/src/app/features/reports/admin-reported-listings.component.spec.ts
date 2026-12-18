import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { ReportedListingsService } from './services/reported-listings.service';
import { AdminReportedListingsComponent } from './admin-reported-listings.component';

const EN = { REPORTS: { ADMIN: {
  TITLE: 'Reported listings', SUBTITLE: 'Review open reports and take moderation action.',
  EMPTY: 'No open reports.', PROPERTY: 'Listing', REASON: 'Reason', REPORTER: 'Reported by',
  DISMISS: 'Dismiss report', REMOVE: 'Remove listing', CONFIRM_TITLE: 'Remove this listing?',
  CONFIRM_REMOVE: 'Confirm removal', CANCEL: 'Cancel', DISMISSED: 'Report dismissed.', REMOVED: 'Listing removed.',
  LOAD_FAILED: 'Could not load reports.', ACTION_FAILED: 'Could not update this report.', PREVIOUS: 'Previous', NEXT: 'Next'
} } };
const page = { content: [{ id: 11, propertyId: 42, propertyTitle: 'Garden flat', reporterId: 7,
  reason: 'Misleading details', status: 'OPEN', createdAt: '2026-12-10T10:00:00Z' }], page: 0, size: 20, totalElements: 1, totalPages: 1 };

describe('AdminReportedListingsComponent', () => {
  let fixture: ComponentFixture<AdminReportedListingsComponent>;
  let service: { listOpen: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn>; removeListing: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = {
      listOpen: vi.fn().mockReturnValue(of(page)),
      dismiss: vi.fn().mockReturnValue(of({})),
      removeListing: vi.fn().mockReturnValue(of({}))
    };
    await TestBed.configureTestingModule({
      imports: [AdminReportedListingsComponent, TranslocoTestingModule.forRoot({
        langs: { en: EN }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' }
      })],
      providers: [{ provide: ReportedListingsService, useValue: service }]
    }).compileComponents();
    fixture = TestBed.createComponent(AdminReportedListingsComponent);
    fixture.detectChanges();
  });

  it('loads the open-only queue and renders reports', () => {
    expect(service.listOpen).toHaveBeenCalledWith(0, 20);
    expect(fixture.nativeElement.textContent).toContain('Garden flat');
    expect(fixture.nativeElement.textContent).toContain('Misleading details');
    expect(fixture.nativeElement.querySelectorAll('[data-testid="report-row"]').length).toBe(1);
  });

  it('dismisses an open report and refreshes the queue', () => {
    (fixture.nativeElement.querySelector('[data-testid="dismiss-report-11"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(service.dismiss).toHaveBeenCalledWith(11);
    expect(service.listOpen).toHaveBeenCalledTimes(2);
  });

  it('requires confirmation before archiving the reported listing', () => {
    (fixture.nativeElement.querySelector('[data-testid="remove-report-11"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(service.removeListing).not.toHaveBeenCalled();
    (fixture.nativeElement.querySelector('[data-testid="confirm-remove"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(service.removeListing).toHaveBeenCalledWith(11);
    expect(service.listOpen).toHaveBeenCalledTimes(2);
  });
});
