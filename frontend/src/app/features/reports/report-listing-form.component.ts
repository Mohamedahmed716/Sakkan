import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ReportedListingsService } from './services/reported-listings.service';

@Component({
  selector: 'app-report-listing-form',
  standalone: true,
  imports: [FormsModule, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" data-testid="report-listing-open" (click)="open()"
      class="mt-3 w-full cursor-pointer rounded-xl border border-rose-200 bg-white py-2.5 ps-4 pe-4 text-sm font-semibold text-rose-700 shadow-2xs transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40">
      {{ 'REPORTS.FORM.BUTTON' | transloco }}
    </button>

    @if (submitted()) {
      <p class="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" role="status" data-testid="report-success">
        {{ 'REPORTS.FORM.SUCCESS' | transloco }}
      </p>
    }

    @if (isOpen()) {
      <form data-testid="report-form" class="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-start dark:border-slate-700 dark:bg-slate-800/70" (submit)="submit($event)">
        <h3 class="text-sm font-bold text-slate-900 dark:text-slate-100">{{ 'REPORTS.FORM.TITLE' | transloco }}</h3>
        <label for="report-reason" class="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          {{ 'REPORTS.FORM.REASON' | transloco }}
          <textarea id="report-reason" name="reason" data-testid="report-reason" required maxlength="2000" rows="3"
            [value]="reason()" (input)="reason.set($any($event.target).value)"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"></textarea>
        </label>
        @if (error()) {
          <p role="alert" data-testid="report-error" class="text-sm text-rose-700 dark:text-rose-300">{{ error()! | transloco }}</p>
        }
        <div class="flex flex-wrap gap-2">
          <button type="submit" data-testid="report-submit" [disabled]="isSubmitting()"
            class="cursor-pointer rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50">
            {{ 'REPORTS.FORM.SUBMIT' | transloco }}
          </button>
          <button type="button" data-testid="report-cancel" (click)="close()" [disabled]="isSubmitting()"
            class="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200">
            {{ 'REPORTS.FORM.CANCEL' | transloco }}
          </button>
        </div>
      </form>
    }
  `
})
export class ReportListingFormComponent {
  readonly propertyId = input.required<number>();
  private readonly service = inject(ReportedListingsService);
  readonly isOpen = signal(false);
  readonly reason = signal('');
  readonly error = signal<string | null>(null);
  readonly submitted = signal(false);
  readonly isSubmitting = signal(false);

  open(): void { this.isOpen.set(true); this.error.set(null); this.submitted.set(false); }
  close(): void { this.isOpen.set(false); this.error.set(null); }

  submit(event: SubmitEvent): void {
    event.preventDefault();
    const reason = this.reason().trim();
    if (!reason) {
      this.error.set('REPORTS.FORM.REQUIRED');
      return;
    }
    if (this.isSubmitting()) return;
    this.error.set(null);
    this.isSubmitting.set(true);
    this.service.create(this.propertyId(), reason).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.isOpen.set(false);
        this.reason.set('');
        this.submitted.set(true);
      },
      error: (response: HttpErrorResponse) => {
        this.isSubmitting.set(false);
        this.error.set(response.status === 409 ? 'REPORTS.FORM.DUPLICATE' : 'REPORTS.FORM.FAILED');
      }
    });
  }
}
