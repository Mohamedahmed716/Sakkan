import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type AppTheme = 'light' | 'dark';

const STORAGE_KEY = 'sakan_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  private readonly themeSignal = signal<AppTheme>(this.resolveInitialTheme());

  readonly currentTheme = this.themeSignal.asReadonly();
  readonly isDark = computed(() => this.themeSignal() === 'dark');

  constructor() {
    this.applyTheme(this.themeSignal(), false);
  }

  setTheme(theme: AppTheme): void {
    this.themeSignal.set(theme);
    this.applyTheme(theme, true);
  }

  toggleTheme(): void {
    this.setTheme(this.themeSignal() === 'dark' ? 'light' : 'dark');
  }

  private resolveInitialTheme(): AppTheme {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        return stored;
      }
      const win = this.document.defaultView;
      if (win && typeof win.matchMedia === 'function') {
        if (win.matchMedia('(prefers-color-scheme: light)').matches) {
          return 'light';
        }
        if (win.matchMedia('(prefers-color-scheme: dark)').matches) {
          return 'dark';
        }
      }
    } catch {
      // Storage or matchMedia may be unavailable in restricted contexts.
    }
    return 'dark';
  }

  private applyTheme(theme: AppTheme, persist: boolean): void {
    const html = this.document.documentElement;
    html.dataset['theme'] = theme;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    html.style.colorScheme = theme;

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors (e.g. private mode).
      }
    }
  }
}
