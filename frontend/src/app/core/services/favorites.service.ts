import { Injectable, computed, signal } from '@angular/core';

const STORAGE_KEY = 'sakan_favorites';

/**
 * Local favorites store backed by Signals and localStorage.
 * TODO: Wire to backend `/api/favorites` endpoints once implemented on the server.
 */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly idsSignal = signal<ReadonlySet<number>>(this.loadInitial());

  readonly favoriteIds = this.idsSignal.asReadonly();
  readonly count = computed(() => this.idsSignal().size);

  isFavorite(propertyId: number): boolean {
    return this.idsSignal().has(propertyId);
  }

  toggle(propertyId: number): boolean {
    const next = new Set(this.idsSignal());
    let added: boolean;
    if (next.has(propertyId)) {
      next.delete(propertyId);
      added = false;
    } else {
      next.add(propertyId);
      added = true;
    }
    this.idsSignal.set(next);
    this.persist(next);
    return added;
  }

  clear(): void {
    const empty = new Set<number>();
    this.idsSignal.set(empty);
    this.persist(empty);
  }

  private loadInitial(): ReadonlySet<number> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return new Set<number>();
      }
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const nums = parsed.filter(
          (v): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0,
        );
        return new Set<number>(nums);
      }
    } catch {
      // Storage unavailable or malformed; fall back to empty set.
    }
    return new Set<number>();
  }

  private persist(ids: ReadonlySet<number>): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      // Ignore storage errors (e.g. private browsing).
    }
  }
}
