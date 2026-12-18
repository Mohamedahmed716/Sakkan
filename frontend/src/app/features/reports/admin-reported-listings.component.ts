import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TranslocoDirective } from '@jsverse/transloco';
import { ReportedListingQueueItem, ReportedListingsService } from './services/reported-listings.service';

@Component({
  selector: 'app-admin-reported-listings',
  standalone: true,
  imports: [DatePipe, TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-reported-listings.component.html'
})
export class AdminReportedListingsComponent {
  private readonly service = inject(ReportedListingsService);
  readonly reports = signal<ReportedListingQueueItem[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly currentPage = signal(0);
  readonly totalPages = signal(0);
  readonly pendingRemovalId = signal<number | null>(null);
  readonly busyReportId = signal<number | null>(null);
  private readonly pageSize = 20;

  constructor() { this.load(); }

  load(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.service.listOpen(this.currentPage(), this.pageSize).subscribe({
      next: (page) => {
        if (this.currentPage() > 0 && this.currentPage() >= page.totalPages) {
          this.currentPage.set(Math.max(0, page.totalPages - 1));
          this.load();
          return;
        }
        this.reports.set(page.content);
        this.totalPages.set(page.totalPages);
        this.isLoading.set(false);
      },
      error: () => { this.error.set('REPORTS.ADMIN.LOAD_FAILED'); this.isLoading.set(false); }
    });
  }

  dismiss(report: ReportedListingQueueItem): void {
    this.runAction(report.id, () => this.service.dismiss(report.id), 'REPORTS.ADMIN.DISMISSED');
  }

  confirmRemoval(): void {
    const id = this.pendingRemovalId();
    if (id === null) return;
    this.runAction(id, () => this.service.removeListing(id), 'REPORTS.ADMIN.REMOVED');
  }

  cancelRemoval(): void { this.pendingRemovalId.set(null); }
  previous(): void { if (this.currentPage() > 0) { this.currentPage.update((page) => page - 1); this.load(); } }
  next(): void { if (this.currentPage() + 1 < this.totalPages()) { this.currentPage.update((page) => page + 1); this.load(); } }

  private runAction(id: number, request: () => ReturnType<ReportedListingsService['dismiss']>, success: string): void {
    if (this.busyReportId() !== null) return;
    this.busyReportId.set(id);
    this.error.set(null);
    this.message.set(null);
    request().subscribe({
      next: () => {
        this.busyReportId.set(null);
        this.pendingRemovalId.set(null);
        this.message.set(success);
        this.load();
      },
      error: () => {
        this.busyReportId.set(null);
        this.error.set('REPORTS.ADMIN.ACTION_FAILED');
      }
    });
  }
}
