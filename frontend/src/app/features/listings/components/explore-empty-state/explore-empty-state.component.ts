import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideDynamicIcon, LucideSearchX } from '@lucide/angular';

@Component({
  selector: 'app-explore-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LucideDynamicIcon],
  template: `
    <div class="empty" data-testid="explore-empty-state">
      <svg [lucideIcon]="SearchXIcon" [size]="28" [strokeWidth]="1.8" aria-hidden="true"></svg>
      <b>{{ 'EXPLORE.EMPTY_TITLE' | transloco }}</b>
      <span>{{ 'EXPLORE.EMPTY_DESC' | transloco }}</span>
      <button
        type="button"
        class="reset-btn"
        data-testid="explore-empty-reset"
        (click)="resetFilters.emit()"
      >
        {{ 'EXPLORE.RESET_FILTERS' | transloco }}
      </button>
    </div>
  `,
  styles: `
    :host {
      grid-column: 1 / -1;
      display: block;
    }
    .empty {
      padding: 80px 20px;
      text-align: center;
      border: 1px dashed var(--line-strong);
      border-radius: 22px;
      color: var(--muted);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }
    .empty b {
      font-family: var(--display);
      font-size: 20px;
      color: var(--text);
    }
    .reset-btn {
      height: 46px;
      padding: 0 20px;
      margin-top: 8px;
      border-radius: 14px;
      border: 1px solid var(--line-strong);
      color: var(--text);
      font-weight: 600;
      font-size: 14px;
      background: transparent;
      cursor: pointer;
      transition: background 0.2s;
    }
    .reset-btn:hover {
      background: var(--hover);
    }
  `,
})
export class ExploreEmptyStateComponent {
  readonly resetFilters = output<void>();
  protected readonly SearchXIcon = LucideSearchX;
}
