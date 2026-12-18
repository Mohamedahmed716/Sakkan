import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../core/services/language.service';
import { ThemeService } from '../../../core/services/theme.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import { RoommateMessagingService } from '../../../features/roommates/services/roommate-messaging.service';
import { UiButtonComponent } from '../ui-button/ui-button.component';

@Component({
  selector: 'app-navbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, TranslocoPipe, UiButtonComponent],
  template: `
    <header
      class="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 shadow-2xs backdrop-blur-md transition-colors dark:border-slate-800/80 dark:bg-slate-900/90"
    >
      <nav
        class="mx-auto flex max-w-screen-2xl flex-wrap items-center gap-2 ps-4 pe-4 py-2.5 sm:ps-5 sm:pe-5 lg:ps-6 lg:pe-6 2xl:flex-nowrap 2xl:gap-3"
        [attr.aria-label]="'NAV.MAIN' | transloco"
      >
        <a
          routerLink="/listings"
          class="me-1 inline-flex shrink-0 items-center gap-2 text-xl font-extrabold tracking-tight text-emerald-700 transition hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
        >
          <span
            aria-hidden="true"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-sm font-black text-white shadow-2xs"
          >
            S
          </span>
          <span>{{ 'APP.TITLE' | transloco }}</span>
        </a>

        <ul class="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-sm font-medium">
          <li>
            <a
              routerLink="/listings"
              routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
              class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              data-testid="nav-listings"
              >{{ 'NAV.LISTINGS' | transloco }}</a
            >
          </li>
          <li>
            <a
              routerLink="/agents"
              routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
              class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              data-testid="nav-agents"
              >{{ 'NAV.AGENTS' | transloco }}</a
            >
          </li>
          @if (canAccessViewings()) {
            <li>
              <a
                routerLink="/viewings"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-viewings"
                >{{ 'NAV.VIEWINGS' | transloco }}</a
              >
            </li>
          }
          @if (isAuthenticated() && tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT')) {
            <li>
              <a
                routerLink="/offers"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-offers"
                >{{ 'NAV.OFFERS' | transloco }}</a
              >
            </li>
          }
          @if (canAccessContractsAndPayments()) {
            <li>
              <a
                routerLink="/contracts"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-contracts"
                >{{ 'NAV.CONTRACTS' | transloco }}</a
              >
            </li>
            <li>
              <a
                routerLink="/payments"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-payments"
                >{{ 'NAV.PAYMENTS' | transloco }}</a
              >
            </li>
          }
          @if (canAccessMyProperties()) {
            <li>
              <a
                routerLink="/properties/mine"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-my-properties"
                >{{ 'NAV.MY_PROPERTIES' | transloco }}</a
              >
            </li>
            <li>
              <a
                routerLink="/leads"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-leads"
                >{{ 'NAV.LEADS' | transloco }}</a
              >
            </li>
          }
          @if (canAccessMaintenance()) {
            <li>
              <a
                routerLink="/maintenance"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-maintenance"
                >{{ 'NAV.MAINTENANCE' | transloco }}</a
              >
            </li>
          }
          @if (showRoommatesNav()) {
            <li>
              <a
                routerLink="/roommates/profile"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-roommates"
                >{{ 'NAV.ROOMMATES' | transloco }}</a
              >
            </li>
            <li>
              <a
                routerLink="/roommates/suggestions"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-roommate-suggestions"
                >{{ 'NAV.ROOMMATE_SUGGESTIONS' | transloco }}</a
              >
            </li>
            <li>
              <a
                routerLink="/roommates/inbox"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-roommate-inbox"
              >
                <span>{{ 'NAV.ROOMMATE_INBOX' | transloco }}</span>
                @if (roommateUnreadCount() > 0) {
                  <span
                    data-testid="nav-roommate-unread-badge"
                    [attr.aria-label]="
                      'NAV.ROOMMATE_UNREAD_ARIA' | transloco: { count: roommateUnreadCount() }
                    "
                    class="inline-flex min-w-5 items-center justify-center rounded-full bg-emerald-600 ps-1.5 pe-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
                  >
                    {{ roommateUnreadCount() > 99 ? '99+' : roommateUnreadCount() }}
                  </span>
                }
              </a>
            </li>
          }
          @if (isAdmin()) {
            <li>
              <a
                routerLink="/admin"
                routerLinkActive="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80"
                class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg ps-2.5 pe-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                data-testid="nav-admin"
                >{{ 'NAV.ADMIN' | transloco }}</a
              >
            </li>
          }
        </ul>

        <div class="ms-auto flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2 xl:flex-nowrap">
          @if (isAuthenticated() && (currentUsername() || currentRole())) {
            <div
              class="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 ps-2.5 pe-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              @if (currentUsername()) {
                <span class="max-w-28 truncate font-semibold text-slate-900 dark:text-white">{{
                  currentUsername()
                }}</span>
              }
              @if (currentRole()) {
                <span
                  class="whitespace-nowrap rounded-full bg-emerald-100 ps-2 pe-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  {{ currentRole() }}
                </span>
              }
            </div>
          }

          <app-ui-button
            variant="outline"
            data-testid="theme-toggle"
            [ariaLabel]="'NAV.TOGGLE_THEME_LABEL' | transloco"
            (clicked)="theme.toggleTheme()"
          >
            <span aria-hidden="true">{{ theme.isDark() ? '☀' : '☾' }}</span>
            <span class="hidden 2xl:inline">{{
              (theme.isDark() ? 'NAV.TOGGLE_THEME_LIGHT' : 'NAV.TOGGLE_THEME_DARK') | transloco
            }}</span>
          </app-ui-button>

          <app-ui-button
            variant="outline"
            data-testid="lang-toggle"
            [ariaLabel]="'NAV.TOGGLE_LANG_LABEL' | transloco"
            (clicked)="language.toggleLanguage()"
            ><span class="whitespace-nowrap">{{ 'NAV.TOGGLE_LANG' | transloco }}</span></app-ui-button
          >

          @if (isAuthenticated()) {
            <app-ui-button variant="secondary" data-testid="nav-logout" (clicked)="logout()">
              <span class="whitespace-nowrap">{{ 'NAV.LOGOUT' | transloco }}</span>
            </app-ui-button>
          } @else {
            <a
              routerLink="/auth"
              class="inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-emerald-600 ps-4 pe-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700 dark:hover:bg-emerald-500"
              data-testid="nav-login"
              >{{ 'NAV.LOGIN' | transloco }}</a
            >
          }
        </div>
      </nav>
    </header>
  `,
})
export class NavbarComponent {
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly tokenStorage = inject(TokenStorageService);
  private readonly router = inject(Router);
  private readonly roommateMessaging = inject(RoommateMessagingService, { optional: true });

  protected readonly isAuthenticated = this.tokenStorage.isAuthenticated;
  protected readonly currentRole = this.tokenStorage.currentRole;
  protected readonly currentUsername = this.tokenStorage.currentUsername;
  protected readonly roommateUnreadCount = computed(
    () => this.roommateMessaging?.unreadCount() ?? 0,
  );

  constructor() {
    effect(() => {
      if (this.showRoommatesNav()) {
        this.roommateMessaging?.refreshUnreadCount();
      } else {
        this.roommateMessaging?.resetUnreadState();
      }
    });
  }
  protected readonly canAccessViewings = computed(
    () =>
      this.tokenStorage.isAuthenticated() &&
      this.tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT'),
  );
  protected readonly canAccessMyProperties = computed(
    () =>
      this.tokenStorage.isAuthenticated() &&
      this.tokenStorage.hasRole('OWNER', 'AGENT'),
  );
  protected readonly canAccessContractsAndPayments = computed(
    () =>
      this.tokenStorage.isAuthenticated() &&
      this.tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT', 'ADMIN'),
  );
  protected readonly canAccessMaintenance = computed(
    () =>
      this.tokenStorage.isAuthenticated() &&
      this.tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT', 'MAINTENANCE_STAFF', 'ADMIN'),
  );
  protected readonly showRoommatesNav = computed(
    () => this.tokenStorage.isAuthenticated() && this.tokenStorage.hasRole('BUYER_TENANT'),
  );
  protected readonly isAdmin = computed(
    () => this.tokenStorage.isAuthenticated() && this.tokenStorage.hasRole('ADMIN'),
  );

  protected logout(): void {
    this.tokenStorage.clear();
    this.router.navigate(['/auth']);
  }
}
