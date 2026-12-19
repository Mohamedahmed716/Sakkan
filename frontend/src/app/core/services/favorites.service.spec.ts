import { TestBed } from '@angular/core/testing';
import { FavoritesService } from './favorites.service';

describe('FavoritesService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('toggles favorites, updates count signal, and persists to localStorage', () => {
    const service = TestBed.inject(FavoritesService);
    expect(service.count()).toBe(0);
    expect(service.isFavorite(7)).toBe(false);

    expect(service.toggle(7)).toBe(true);
    expect(service.isFavorite(7)).toBe(true);
    expect(service.count()).toBe(1);
    expect(JSON.parse(localStorage.getItem('sakan_favorites') ?? '[]')).toEqual([7]);

    expect(service.toggle(7)).toBe(false);
    expect(service.isFavorite(7)).toBe(false);
    expect(service.count()).toBe(0);
  });

  it('hydrates saved IDs from localStorage on creation', () => {
    localStorage.setItem('sakan_favorites', JSON.stringify([3, 9]));
    const service = TestBed.inject(FavoritesService);
    expect(service.isFavorite(3)).toBe(true);
    expect(service.isFavorite(9)).toBe(true);
    expect(service.count()).toBe(2);
  });
});
