import { ChangeDetectionStrategy, Component, input, output, signal, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ReviewService } from '../services/review.service';

@Component({
  selector: 'app-review-form',
  standalone: true,
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-start dark:border-emerald-900 dark:bg-emerald-950/30"
      (submit)="submit($event)"
    >
      <h3 class="font-bold text-slate-900 dark:text-slate-100">
        {{ 'REVIEW.FORM.TITLE' | transloco }}
      </h3>
      <fieldset class="mt-3">
        <legend class="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
          {{ 'REVIEW.FORM.LABEL' | transloco }}
        </legend>
        <div class="flex gap-2" role="group" [attr.aria-label]="'REVIEW.FORM.LABEL' | transloco">
          @for (value of ratings; track value) {
            <button
              type="button"
              class="rounded-lg border px-3 py-2 text-lg"
              [class.bg-amber-100]="rating() === value"
              [attr.aria-label]="'REVIEW.FORM.STAR' | transloco: { rating: value }"
              [attr.aria-pressed]="rating() === value"
              [attr.data-testid]="'review-rating-' + value"
              (click)="selectRating(value)"
            >
              {{ value }}★
            </button>
          }
        </div>
      </fieldset>
      <label
        class="mt-3 block text-sm font-medium text-slate-700 dark:text-slate-300"
        for="review-comment"
        >{{ 'REVIEW.FORM.COMMENT' | transloco }}</label
      >
      <textarea
        id="review-comment"
        data-testid="review-comment"
        maxlength="1000"
        rows="3"
        class="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        [value]="comment()"
        (input)="comment.set($any($event.target).value)"
      ></textarea>
      @if (validationError()) {
        <p class="mt-2 text-sm text-rose-700" role="alert">{{ validationError()! | transloco }}</p>
      }
      @if (error()) {
        <p class="mt-2 text-sm text-rose-700" role="alert">{{ 'REVIEW.FORM.ERROR' | transloco }}</p>
      }
      @if (success()) {
        <p class="mt-2 text-sm text-emerald-700" role="status">
          {{ 'REVIEW.FORM.SUCCESS' | transloco }}
        </p>
      }
      <div class="mt-4 flex gap-2">
        <button
          type="submit"
          data-testid="review-submit"
          [disabled]="!rating() || submitting() || success()"
          class="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {{ 'REVIEW.FORM.SUBMIT' | transloco }}
        </button>
        <button
          type="button"
          data-testid="review-cancel"
          [disabled]="submitting()"
          (click)="cancelled.emit()"
          class="rounded-lg border px-4 py-2 text-sm font-semibold"
        >
          {{ 'REVIEW.FORM.CANCEL' | transloco }}
        </button>
      </div>
    </form>
  `,
})
export class ReviewFormComponent {
  private readonly reviews = inject(ReviewService);
  readonly viewingId = input.required<number>();
  readonly submitted = output<void>();
  readonly cancelled = output<void>();
  readonly ratings = [1, 2, 3, 4, 5];
  readonly rating = signal<number | null>(null);
  readonly comment = signal('');
  readonly submitting = signal(false);
  readonly success = signal(false);
  readonly error = signal(false);
  readonly validationError = signal<string | null>('REVIEW.FORM.CHOOSE_RATING');

  selectRating(value: number): void {
    this.rating.set(value);
    this.validationError.set(null);
  }

  submit(event: Event): void {
    event.preventDefault();
    const rating = this.rating();
    if (!rating) {
      this.validationError.set('REVIEW.FORM.CHOOSE_RATING');
      return;
    }
    this.validationError.set(null);
    this.error.set(false);
    this.submitting.set(true);
    const comment = this.comment().trim();
    this.reviews
      .createForViewing({ viewingId: this.viewingId(), rating, ...(comment ? { comment } : {}) })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.success.set(true);
          this.submitted.emit();
        },
        error: () => {
          this.submitting.set(false);
          this.error.set(true);
        },
      });
  }
}
