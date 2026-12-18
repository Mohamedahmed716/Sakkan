import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from './core/services/auth.service';
import { LanguageService } from './core/services/language.service';
import { ThemeService } from './core/services/theme.service';
import { TokenStorageService } from './core/services/token-storage.service';
import { NavbarComponent } from './shared/components/navbar/navbar.component';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, NavbarComponent],
  template: `
    <div
      class="flex min-h-screen flex-col bg-[var(--bg)] text-start text-[var(--text)] transition-colors duration-200"
    >
      <app-navbar />
      @if (isFullBleedRoute()) {
        <div class="w-full flex-1">
          <router-outlet />
        </div>
      } @else {
        <main class="mx-auto w-full max-w-7xl flex-1 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 lg:ps-8 lg:pe-8">
          <router-outlet />
        </main>
      }
    </div>
  `,
})
export class AppComponent implements OnInit {
  /** Injected eagerly so <html dir/lang> + Transloco and color theme are restored on boot. */
  private readonly language = inject(LanguageService);
  private readonly theme = inject(ThemeService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isFullBleedRoute = signal<boolean>(this.checkFullBleed(this.router.url));

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((e) => {
        this.isFullBleedRoute.set(this.checkFullBleed(e.urlAfterRedirects));
      });
  }

  ngOnInit(): void {
    if (this.tokenStorage.isAuthenticated()) {
      this.auth?.me().subscribe({ error: () => undefined });
    }
  }

  private checkFullBleed(url: string): boolean {
    const path = url.split('?')[0].split('#')[0];
    return path === '' || path === '/' || path === '/listings';
  }
}
