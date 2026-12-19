import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideBadgeCheck,
  LucideBath,
  LucideBedDouble,
  LucideBuilding2,
  LucideCalendarCheck,
  LucideCrown,
  LucideDynamicIcon,
  LucideHeart,
  LucideMapPin,
  LucideRuler,
} from '@lucide/angular';
import { LanguageService } from '../../../../core/services/language.service';
import { ExploreProperty } from '../../models/explore-property.model';

@Component({
  selector: 'app-explore-property-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LucideDynamicIcon],
  template: `
    <article
      class="card sakan-rise-card"
      [style.animation-delay.ms]="index() * 70"
      data-testid="explore-property-card"
    >
      <div class="media">
        @if (hasImage()) {
          <img
            [src]="property().imageUrl!"
            [alt]="displayTitle()"
            loading="lazy"
            (error)="onImageError()"
            data-testid="card-image"
          />
        } @else {
          <div class="media-fallback" data-testid="card-image-fallback" aria-hidden="true">
            <svg [lucideIcon]="Building2Icon" [size]="40" [strokeWidth]="1.5"></svg>
          </div>
        }

        <div class="tags">
          <span
            class="tag purpose"
            [class.sale]="property().purpose === 'sale'"
            data-testid="card-purpose-tag"
          >
            {{ (property().purpose === 'rent' ? 'EXPLORE.FOR_RENT' : 'EXPLORE.FOR_SALE') | transloco }}
          </span>
          <span class="tag">{{ 'EXPLORE.TYPES.' + property().type | transloco }}</span>
        </div>

        <button
          type="button"
          class="fav"
          [attr.aria-pressed]="isFavorite()"
          [attr.aria-label]="'EXPLORE.SAVE_ARIA' | transloco: { title: displayTitle() }"
          data-testid="card-favorite-btn"
          (click)="onFavoriteClick($event)"
        >
          <svg [lucideIcon]="HeartIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
        </button>

        <div class="media-meta">
          @if (property().verified) {
            <span class="verified" data-testid="card-verified-badge">
              <svg [lucideIcon]="BadgeCheckIcon" [size]="14" [strokeWidth]="2" aria-hidden="true"></svg>
              {{ 'EXPLORE.VERIFIED_LISTING' | transloco }}
            </span>
          } @else {
            <span></span>
          }

          @if (property().featured) {
            <span class="tag featured" data-testid="card-featured-tag">
              <svg [lucideIcon]="CrownIcon" [size]="12" [strokeWidth]="2" aria-hidden="true"></svg>
              {{ 'EXPLORE.FEATURED' | transloco }}
            </span>
          }
        </div>
      </div>

      <div class="body">
        <div class="price" data-testid="card-price">
          <span class="cur">{{ property().currency }}</span>
          <span>{{ formattedPrice() }}</span>
          @if (property().purpose === 'rent') {
            <span class="per" data-testid="card-per-month">{{ 'EXPLORE.PER_MONTH' | transloco }}</span>
          }
        </div>

        <h3 class="title" dir="auto" data-testid="card-title">{{ displayTitle() }}</h3>

        <p class="loc" data-testid="card-location">
          <svg [lucideIcon]="MapPinIcon" [size]="15" [strokeWidth]="1.8" aria-hidden="true"></svg>
          <span>{{ displayLocation() }}</span>
        </p>

        <div class="specs">
          <span class="spec">
            <svg [lucideIcon]="BedDoubleIcon" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
            <b>{{ formatNum(property().bedrooms) }}</b>
            {{ 'EXPLORE.BEDS' | transloco }}
          </span>
          <span class="spec">
            <svg [lucideIcon]="BathIcon" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
            <b>{{ formatNum(property().bathrooms) }}</b>
            {{ 'EXPLORE.BATHS' | transloco }}
          </span>
          <span class="spec">
            <svg [lucideIcon]="RulerIcon" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
            <b>{{ formatNum(property().areaSqm) }}</b>
            {{ 'EXPLORE.SQM' | transloco }}
          </span>
        </div>

        <div class="actions">
          <a
            [routerLink]="['/listings', property().id]"
            class="btn-ghost"
            data-testid="card-details-link"
          >
            {{ 'EXPLORE.DETAILS' | transloco }}
          </a>
          <a
            [routerLink]="['/viewings/request', property().id]"
            class="btn-primary"
            data-testid="card-book-link"
          >
            <svg [lucideIcon]="CalendarCheckIcon" [size]="16" [strokeWidth]="2" aria-hidden="true"></svg>
            <span>{{ 'EXPLORE.BOOK_VIEWING' | transloco }}</span>
          </a>
        </div>
      </div>
    </article>
  `,
  styles: `
    .card {
      display: flex;
      flex-direction: column;
      height: 100%;
      border-radius: 22px;
      background: var(--surface);
      border: 1px solid var(--line);
      overflow: hidden;
      transition: transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1), border-color 0.3s, box-shadow 0.3s;
      opacity: 0;
      animation: sakan-rise 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) forwards;
    }
    .card:hover {
      transform: translateY(-6px);
      border-color: var(--line-strong);
      box-shadow: 0 30px 60px rgba(0, 0, 0, 0.35);
    }
    @media (prefers-reduced-motion: reduce) {
      .card {
        animation: none;
        opacity: 1;
      }
      .card:hover {
        transform: none;
      }
    }
    .media {
      position: relative;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      background: var(--hover);
    }
    .media img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .card:hover .media img {
      transform: scale(1.05);
    }
    .media-fallback {
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      color: var(--muted);
      background: linear-gradient(
        135deg,
        color-mix(in oklab, var(--accent) 14%, var(--surface)) 0%,
        var(--surface) 100%
      );
    }
    .media::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(6, 9, 19, 0.35) 0%,
        transparent 30%,
        transparent 55%,
        rgba(6, 9, 19, 0.75) 100%
      );
      pointer-events: none;
    }
    .tags {
      position: absolute;
      top: 14px;
      inset-inline-start: 14px;
      display: flex;
      gap: 6px;
      z-index: 2;
    }
    .tag {
      height: 28px;
      padding: 0 11px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #f4f6f8;
      background: rgba(6, 9, 19, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.18);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    :host-context([dir='rtl']) .tag {
      letter-spacing: 0;
    }
    .tag.purpose::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--accent);
    }
    .tag.sale.purpose::before {
      background: var(--gold);
    }
    .tag.featured {
      color: var(--gold);
      border-color: color-mix(in oklab, var(--gold) 45%, transparent);
    }
    .fav {
      position: absolute;
      top: 12px;
      inset-inline-end: 12px;
      z-index: 2;
      width: 38px;
      height: 38px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      color: #f4f6f8;
      background: rgba(6, 9, 19, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.18);
      backdrop-filter: blur(12px);
      cursor: pointer;
      transition: transform 0.2s;
    }
    .fav:hover {
      transform: scale(1.08);
    }
    .fav[aria-pressed='true'] svg {
      fill: #f43f5e;
      stroke: #f43f5e;
    }
    .media-meta {
      position: absolute;
      bottom: 14px;
      inset-inline: 16px;
      z-index: 2;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      color: #f4f6f8;
      font-size: 12px;
      font-weight: 500;
    }
    .media-meta .verified {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .media-meta .verified svg {
      color: var(--accent);
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 22px;
      flex: 1;
    }
    .price {
      display: flex;
      align-items: baseline;
      gap: 8px;
      font-family: var(--display);
      font-weight: 800;
      font-size: 28px;
      letter-spacing: -0.025em;
      color: var(--accent);
      line-height: 1;
    }
    .price .cur {
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0;
    }
    .price .per {
      font-family: var(--body);
      font-size: 13px;
      font-weight: 500;
      color: var(--muted);
      letter-spacing: 0;
    }
    .title {
      font-family: var(--display);
      font-weight: 700;
      font-size: 18px;
      line-height: 1.3;
      letter-spacing: -0.01em;
      color: var(--text);
      display: -webkit-box;
      -webkit-line-clamp: 1;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .loc {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 14px;
      color: var(--muted);
      margin-top: -8px;
    }
    .specs {
      display: flex;
      align-items: center;
      padding: 12px 0;
      border-block: 1px solid var(--line);
      font-size: 14px;
    }
    .spec {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: var(--muted);
    }
    .spec:first-child {
      justify-content: flex-start;
    }
    .spec:last-child {
      justify-content: flex-end;
    }
    .spec b {
      color: var(--text);
      font-weight: 600;
    }
    .spec + .spec {
      border-inline-start: 1px solid var(--line);
    }
    .actions {
      display: flex;
      gap: 10px;
      margin-top: auto;
    }
    .btn-ghost,
    .btn-primary {
      flex: 1;
      height: 46px;
      border-radius: 14px;
      font-weight: 600;
      font-size: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-decoration: none;
      transition: background 0.2s, box-shadow 0.2s, transform 0.2s;
    }
    .btn-ghost {
      border: 1px solid var(--line-strong);
      color: var(--text);
    }
    .btn-ghost:hover {
      background: var(--hover);
    }
    .btn-primary {
      flex: 1.4;
      background: var(--accent);
      color: var(--on-accent);
      font-weight: 700;
      box-shadow: 0 8px 24px color-mix(in oklab, var(--accent) 30%, transparent);
    }
    .btn-primary:hover {
      box-shadow: 0 10px 32px color-mix(in oklab, var(--accent) 55%, transparent);
      transform: translateY(-1px);
    }
  `,
})
export class ExplorePropertyCardComponent {
  private readonly language = inject(LanguageService);

  readonly property = input.required<ExploreProperty>();
  readonly index = input<number>(0);
  readonly isFavorite = input<boolean>(false);
  readonly favoriteToggled = output<number>();

  private readonly imageFailed = signal(false);

  protected readonly Building2Icon = LucideBuilding2;
  protected readonly HeartIcon = LucideHeart;
  protected readonly BadgeCheckIcon = LucideBadgeCheck;
  protected readonly CrownIcon = LucideCrown;
  protected readonly MapPinIcon = LucideMapPin;
  protected readonly BedDoubleIcon = LucideBedDouble;
  protected readonly BathIcon = LucideBath;
  protected readonly RulerIcon = LucideRuler;
  protected readonly CalendarCheckIcon = LucideCalendarCheck;

  protected readonly hasImage = computed(() => !!this.property().imageUrl && !this.imageFailed());

  protected readonly displayTitle = computed(() =>
    this.language.currentLang() === 'ar' ? this.property().titleAr : this.property().titleEn,
  );

  protected readonly displayLocation = computed(() =>
    this.language.currentLang() === 'ar' ? this.property().locationAr : this.property().locationEn,
  );

  protected readonly formattedPrice = computed(() => this.formatNum(this.property().price));

  protected formatNum(value: number): string {
    const locale = this.language.currentLang() === 'ar' ? 'ar-EG' : 'en-US';
    return new Intl.NumberFormat(locale).format(value);
  }

  protected onImageError(): void {
    this.imageFailed.set(true);
  }

  protected onFavoriteClick(event: Event): void {
    event.stopPropagation();
    this.favoriteToggled.emit(this.property().id);
  }
}
