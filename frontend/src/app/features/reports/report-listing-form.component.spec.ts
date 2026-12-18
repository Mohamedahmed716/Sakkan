import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { ReportedListingsService } from './services/reported-listings.service';
import { ReportListingFormComponent } from './report-listing-form.component';

const EN = { REPORTS: { FORM: {
  BUTTON: 'Report listing', TITLE: 'Why are you reporting this listing?', REASON: 'Reason',
  SUBMIT: 'Send report', CANCEL: 'Cancel', REQUIRED: 'A reason is required.',
  SUCCESS: 'Your report was submitted.', DUPLICATE: 'You already have an open report for this listing.',
  FAILED: 'Could not submit your report.'
} } };

describe('ReportListingFormComponent', () => {
  let fixture: ComponentFixture<ReportListingFormComponent>;
  let service: { create: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = { create: vi.fn().mockReturnValue(of({ id: 9 })) };
    await TestBed.configureTestingModule({
      imports: [ReportListingFormComponent, TranslocoTestingModule.forRoot({
        langs: { en: EN }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' }
      })],
      providers: [{ provide: ReportedListingsService, useValue: service }]
    }).compileComponents();
    fixture = TestBed.createComponent(ReportListingFormComponent);
    fixture.componentRef.setInput('propertyId', 42);
    fixture.detectChanges();
  });

  it('opens a reason-required form and prevents a blank submission', () => {
    (fixture.nativeElement.querySelector('[data-testid="report-listing-open"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const reason = fixture.nativeElement.querySelector('[data-testid="report-reason"]') as HTMLTextAreaElement;
    expect(reason.required).toBe(true);
    (fixture.nativeElement.querySelector('[data-testid="report-form"]') as HTMLFormElement)
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(service.create).not.toHaveBeenCalled();
  });

  it('submits a non-empty reason and shows a success message', () => {
    (fixture.nativeElement.querySelector('[data-testid="report-listing-open"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const reason = fixture.nativeElement.querySelector('[data-testid="report-reason"]') as HTMLTextAreaElement;
    reason.value = 'Misleading listing details';
    reason.dispatchEvent(new Event('input', { bubbles: true }));
    (fixture.nativeElement.querySelector('[data-testid="report-form"]') as HTMLFormElement)
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(service.create).toHaveBeenCalledWith(42, 'Misleading listing details');
    expect(fixture.nativeElement.querySelector('[data-testid="report-success"]')?.textContent).toContain('Your report was submitted.');
  });

  it('keeps the form open and explains an existing open report', () => {
    service.create.mockReturnValue(throwError(() => ({ status: 409 })));
    (fixture.nativeElement.querySelector('[data-testid="report-listing-open"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const reason = fixture.nativeElement.querySelector('[data-testid="report-reason"]') as HTMLTextAreaElement;
    reason.value = 'Duplicate';
    reason.dispatchEvent(new Event('input', { bubbles: true }));
    (fixture.nativeElement.querySelector('[data-testid="report-form"]') as HTMLFormElement)
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="report-form"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="report-error"]')?.textContent).toContain('You already have an open report');
  });
});
