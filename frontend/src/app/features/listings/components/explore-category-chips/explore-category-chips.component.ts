import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideBedSingle,
  LucideBriefcase,
  LucideBuilding,
  LucideDynamicIcon,
  LucideHouse,
  LucideIconInput,
  LucideLayers,
  LucideLayoutGrid,
  LucideWarehouse,
} from '@lucide/angular';
import { EXPLORE_CATEGORIES, ExploreCategory } from '../../models/explore-property.model';

const CATEGORY_ICONS: Readonly<Record<ExploreCategory, LucideIconInput>> = {
  all: LucideLayoutGrid,
  Apartment: LucideBuilding,
  Villa: LucideHouse,
  Duplex: LucideLayers,
  Studio: LucideBedSingle,
  Townhouse: LucideWarehouse,
  Office: LucideBriefcase,
};

@Component({
  selector: 'app-explore-category-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LucideDynamicIcon],
  template: `
    <div
      class="cats"
      role="group"
      [attr.aria-label]="'EXPLORE.CATEGORY_ARIA' | transloco"
      data-testid="explore-categories"
    >
      @for (cat of categories; track cat) {
        <button
          type="button"
          class="cat"
          [attr.aria-pressed]="selected() === cat"
          [attr.data-testid]="'cat-' + cat"
          (click)="categorySelected.emit(cat)"
        >
          <svg [lucideIcon]="iconFor(cat)" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
          <span>{{ 'EXPLORE.CATS.' + cat | transloco }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      flex: 1;
    }
    .cats {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      scrollbar-width: none;
      mask-image: linear-gradient(90deg, #000 92%, transparent);
    }
    :host-context([dir='rtl']) .cats {
      mask-image: linear-gradient(270deg, #000 92%, transparent);
    }
    .cats::-webkit-scrollbar {
      display: none;
    }
    .cat {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 42px;
      padding: 0 16px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 500;
      color: var(--muted);
      border: 1px solid var(--line);
      background: transparent;
      white-space: nowrap;
      cursor: pointer;
      transition: color 0.2s, border-color 0.2s, background 0.2s;
    }
    .cat:hover {
      color: var(--text);
      border-color: var(--line-strong);
    }
    .cat[aria-pressed='true'] {
      color: var(--text);
      border-color: color-mix(in oklab, var(--accent) 60%, transparent);
      background: color-mix(in oklab, var(--accent) 12%, transparent);
    }
    .cat[aria-pressed='true'] svg {
      color: var(--accent);
    }
  `,
})
export class ExploreCategoryChipsComponent {
  readonly selected = input<ExploreCategory>('all');
  readonly categorySelected = output<ExploreCategory>();
  protected readonly categories = EXPLORE_CATEGORIES;

  protected iconFor(cat: ExploreCategory): LucideIconInput {
    return CATEGORY_ICONS[cat];
  }
}
