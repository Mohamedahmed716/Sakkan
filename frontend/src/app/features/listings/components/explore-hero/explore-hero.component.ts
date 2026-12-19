import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../../core/services/language.service';

@Component({
  selector: 'app-explore-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  template: `
    <section class="hero" data-testid="explore-hero">
      <div class="hero-bg">
        <img
          src="/assets/images/explore/hero.jpg"
          alt=""
          width="1920"
          height="820"
          fetchpriority="high"
        />
      </div>

      <div class="hero-inner">
        <span class="live-pill" data-testid="hero-live-pill">
          <span class="dot" aria-hidden="true"></span>
          <span>
            <b>{{ verifiedCountLabel() }}</b>
            {{ 'EXPLORE.VERIFIED_COUNT_LABEL' | transloco }}
          </span>
        </span>

        <h1>
          {{ 'EXPLORE.HERO_TITLE_BEFORE' | transloco }}<em>{{ 'EXPLORE.HERO_TITLE_ACCENT' | transloco }}</em>
        </h1>

        <p class="hero-sub">{{ 'EXPLORE.HERO_SUB' | transloco }}</p>

        <ng-content />
      </div>
    </section>
  `,
  styles: `
    .hero {
      position: relative;
      z-index: 20;
      margin: -76px 0 0;
      padding: 170px 24px 0;
      isolation: isolate;
    }
    .hero-bg {
      position: absolute;
      inset: 0 0 auto 0;
      height: 560px;
      z-index: -1;
      overflow: hidden;
    }
    .hero-bg img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center 60%;
    }
    .hero-bg::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        color-mix(in oklab, var(--bg) 55%, transparent) 0%,
        color-mix(in oklab, var(--bg) 35%, transparent) 40%,
        var(--bg) 100%
      );
    }
    .hero-inner {
      max-width: 1360px;
      margin: 0 auto;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }
    .live-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      height: 32px;
      padding: 0 14px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 500;
      background: var(--glass);
      border: 1px solid var(--line-strong);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    .live-pill b {
      font-weight: 600;
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--accent);
      box-shadow:
        0 0 0 3px color-mix(in oklab, var(--accent) 25%, transparent),
        0 0 12px var(--accent);
    }
    h1 {
      font-family: var(--display);
      font-weight: 800;
      font-size: clamp(40px, 6vw, 76px);
      line-height: 1.02;
      letter-spacing: -0.035em;
      text-wrap: balance;
      max-width: 900px;
      color: var(--text);
    }
    :host-context([dir='rtl']) h1 {
      letter-spacing: 0;
      line-height: 1.2;
    }
    h1 em {
      font-style: normal;
      color: var(--accent);
    }
    .hero-sub {
      color: var(--muted);
      font-size: 17px;
      max-width: 560px;
      text-wrap: pretty;
    }

    @media (max-width: 720px) {
      .hero {
        padding-top: 130px;
      }
    }
  `,
})
export class ExploreHeroComponent {
  private readonly language = inject(LanguageService);

  readonly verifiedCount = input<number | null>(null);

  protected readonly verifiedCountLabel = computed(() => {
    const locale = this.language.currentLang() === 'ar' ? 'ar-EG' : 'en-US';
    const nf = new Intl.NumberFormat(locale);
    const count = this.verifiedCount();
    if (count != null && count > 0) {
      return `${nf.format(count)}+`;
    }
    return `${nf.format(5000)}+`;
  });
}
