import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule, TranslocoService } from '@jsverse/transloco';
import { of } from 'rxjs';
import { ReviewService } from '../services/review.service';
import { ReviewFormComponent } from './review-form.component';

const translations = {
  en: {
    REVIEW: {
      FORM: {
        TITLE: 'Rate this agent',
        LABEL: 'Your rating',
        STAR: 'Select {{rating}} out of 5 stars',
        COMMENT: 'Comment (optional)',
        SUBMIT: 'Submit review',
        CANCEL: 'Cancel',
        CHOOSE_RATING: 'Choose a rating from 1 to 5.',
        SUCCESS: 'Thank you for your review.',
        ERROR: 'Could not submit the review. Please try again.',
      },
    },
  },
  ar: {
    REVIEW: {
      FORM: {
        TITLE: 'قيّم هذا الوسيط',
        LABEL: 'تقييمك',
        STAR: 'اختر {{rating}} من 5 نجوم',
        COMMENT: 'تعليق (اختياري)',
        SUBMIT: 'إرسال التقييم',
        CANCEL: 'إلغاء',
        CHOOSE_RATING: 'اختر تقييماً من 1 إلى 5.',
        SUCCESS: 'شكراً على تقييمك.',
        ERROR: 'تعذر إرسال التقييم. حاول مرة أخرى.',
      },
    },
  },
};

describe('ReviewFormComponent', () => {
  let fixture: ComponentFixture<ReviewFormComponent>;
  let service: { createForViewing: ReturnType<typeof vi.fn> };

  async function setup(language: 'en' | 'ar' = 'en') {
    service = { createForViewing: vi.fn().mockReturnValue(of({ id: 1 })) };
    await TestBed.configureTestingModule({
      imports: [
        ReviewFormComponent,
        TranslocoTestingModule.forRoot({
          langs: translations,
          translocoConfig: { availableLangs: ['en', 'ar'], defaultLang: language },
        }),
      ],
      providers: [{ provide: ReviewService, useValue: service }],
    }).compileComponents();
    TestBed.inject(TranslocoService).setActiveLang(language);
    fixture = TestBed.createComponent(ReviewFormComponent);
    fixture.componentRef.setInput('viewingId', 44);
    fixture.detectChanges();
  }

  it('keeps submit disabled until a 1–5 rating is selected', async () => {
    await setup();
    const submit = fixture.nativeElement.querySelector(
      '[data-testid="review-submit"]',
    ) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fixture.nativeElement.querySelector('[data-testid="review-rating-4"]').click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(false);
  });

  it('submits the selected rating and optional comment, then emits completion', async () => {
    await setup();
    const submitted = vi.fn();
    fixture.componentInstance.submitted.subscribe(submitted);
    fixture.nativeElement.querySelector('[data-testid="review-rating-5"]').click();
    const comment = fixture.nativeElement.querySelector(
      '[data-testid="review-comment"]',
    ) as HTMLTextAreaElement;
    comment.value = 'Helpful agent';
    comment.dispatchEvent(new Event('input'));
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(service.createForViewing).toHaveBeenCalledWith({
      viewingId: 44,
      rating: 5,
      comment: 'Helpful agent',
    });
    expect(submitted).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Thank you for your review.');
  });

  it('shows Arabic labels and validation feedback when Arabic is active', async () => {
    await setup('ar');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('قيّم هذا الوسيط');
    expect(fixture.nativeElement.textContent).toContain('اختر تقييماً من 1 إلى 5.');
  });
});
