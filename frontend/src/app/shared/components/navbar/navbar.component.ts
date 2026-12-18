import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideBuilding2,
  LucideCalendarClock,
  LucideChevronDown,
  LucideCompass,
  LucideDynamicIcon,
  LucideFileSignature,
  LucideFlag,
  LucideHandCoins,
  LucideHeart,
  LucideHome,
  LucideInbox,
  LucideLogOut,
  LucideMessageCircle,
  LucideMoon,
  LucideShieldCheck,
  LucideSparkles,
  LucideSun,
  LucideUserRound,
  LucideUsers,
  LucideWallet,
  LucideWrench,
} from '@lucide/angular';
import { FavoritesService } from '../../../core/services/favorites.service';
import { LanguageService } from '../../../core/services/language.service';
import { ThemeService } from '../../../core/services/theme.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import { RoommateMessagingService } from '../../../features/roommates/services/roommate-messaging.service';

type DropdownId = 'activity' | 'roommates' | 'manage' | 'admin' | null;

@Component({
  selector: 'app-navbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, TranslocoPipe, LucideDynamicIcon],
  template: `
    <header class="topbar" data-testid="navbar-header">
      <div class="topbar-inner" [class.scrolled]="isScrolled()" data-testid="topbar-inner">
        <a
          routerLink="/listings"
          class="brand"
          data-testid="nav-brand"
        >
          <span class="brand-mark" aria-hidden="true">
            <svg [lucideIcon]="Building2Icon" [size]="18" [strokeWidth]="2.2"></svg>
          </span>
          <span>Sakan</span>
          <small>سكن</small>
        </a>

        <nav class="nav" [attr.aria-label]="'NAV.MAIN' | transloco" data-testid="primary-nav">
          <div class="nav-item">
            <a
              routerLink="/listings"
              [queryParams]="{}"
              routerLinkActive="is-active"
              [routerLinkActiveOptions]="{ exact: false }"
              class="nav-btn"
              data-testid="nav-listings"
            >
              <svg [lucideIcon]="CompassIcon" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
              <span>{{ 'NAV.EXPLORE' | transloco }}</span>
            </a>
          </div>

          <div class="nav-item">
            <a
              routerLink="/agents"
              routerLinkActive="is-active"
              class="nav-btn"
              data-testid="nav-agents"
            >
              <span>{{ 'NAV.AGENTS' | transloco }}</span>
            </a>
          </div>

          @if (showActivityMenu()) {
            <div class="nav-item">
              <button
                type="button"
                class="nav-btn"
                [attr.aria-expanded]="openMenu() === 'activity'"
                aria-haspopup="true"
                data-testid="nav-activity-btn"
                (click)="toggleMenu('activity', $event)"
              >
                <span>{{ 'NAV.ACTIVITY' | transloco }}</span>
                <svg [lucideIcon]="ChevronDownIcon" [size]="14" [strokeWidth]="2" class="chev" aria-hidden="true"></svg>
              </button>

              <div
                class="menu"
                [class.open]="openMenu() === 'activity'"
                role="menu"
                data-testid="menu-activity"
                (click)="$event.stopPropagation()"
              >
                @if (canAccessViewings()) {
                  <a routerLink="/viewings" role="menuitem" data-testid="nav-viewings" (click)="closeMenus()">
                    <svg [lucideIcon]="CalendarClockIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                    <span>{{ 'NAV.VIEWINGS' | transloco }}</span>
                  </a>
                }
                @if (canAccessOffers()) {
                  <a routerLink="/offers" role="menuitem" data-testid="nav-offers" (click)="closeMenus()">
                    <svg [lucideIcon]="HandCoinsIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                    <span>{{ 'NAV.OFFERS' | transloco }}</span>
                  </a>
                }
                @if (canAccessContractsAndPayments()) {
                  <a routerLink="/contracts" role="menuitem" data-testid="nav-contracts" (click)="closeMenus()">
                    <svg [lucideIcon]="FileSignatureIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                    <span>{{ 'NAV.CONTRACTS' | transloco }}</span>
                  </a>
                  <a routerLink="/payments" role="menuitem" data-testid="nav-payments" (click)="closeMenus()">
                    <svg [lucideIcon]="WalletIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                    <span>{{ 'NAV.PAYMENTS' | transloco }}</span>
                  </a>
                }
                @if (canAccessMaintenance()) {
                  <a routerLink="/maintenance" role="menuitem" data-testid="nav-maintenance" (click)="closeMenus()">
                    <svg [lucideIcon]="WrenchIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                    <span>{{ 'NAV.MAINTENANCE' | transloco }}</span>
                  </a>
                }
              </div>
            </div>
          }

          @if (showRoommatesNav()) {
            <div class="nav-item">
              <button
                type="button"
                class="nav-btn"
                [attr.aria-expanded]="openMenu() === 'roommates'"
                aria-haspopup="true"
                data-testid="nav-roommates-btn"
                (click)="toggleMenu('roommates', $event)"
              >
                <span>{{ 'NAV.ROOMMATES' | transloco }}</span>
                @if (roommateUnreadCount() > 0) {
                  <span
                    class="dot"
                    data-testid="nav-roommate-unread-dot"
                    [attr.aria-label]="'NAV.ROOMMATE_UNREAD_ARIA' | transloco: { count: roommateUnreadCount() }"
                  ></span>
                }
                <svg [lucideIcon]="ChevronDownIcon" [size]="14" [strokeWidth]="2" class="chev" aria-hidden="true"></svg>
              </button>

              <div
                class="menu"
                [class.open]="openMenu() === 'roommates'"
                role="menu"
                data-testid="menu-roommates"
                (click)="$event.stopPropagation()"
              >
                <a routerLink="/roommates/profile" role="menuitem" data-testid="nav-roommates" (click)="closeMenus()">
                  <svg [lucideIcon]="UserRoundIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  <span>{{ 'NAV.MY_PROFILE' | transloco }}</span>
                </a>
                <a routerLink="/roommates/suggestions" role="menuitem" data-testid="nav-roommate-suggestions" (click)="closeMenus()">
                  <svg [lucideIcon]="SparklesIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  <span>{{ 'NAV.ROOMMATE_SUGGESTIONS' | transloco }}</span>
                </a>
                <a routerLink="/roommates/inbox" role="menuitem" data-testid="nav-roommate-inbox" (click)="closeMenus()">
                  <svg [lucideIcon]="MessageCircleIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  <span>{{ 'NAV.ROOMMATE_INBOX' | transloco }}</span>
                  @if (roommateUnreadCount() > 0) {
                    <span class="count" data-testid="nav-roommate-unread-badge">
                      {{ roommateUnreadCount() > 99 ? '99+' : roommateUnreadCount() }}
                    </span>
                  }
                </a>
              </div>
            </div>
          }

          @if (canAccessMyProperties()) {
            <div class="nav-item">
              <button
                type="button"
                class="nav-btn"
                [attr.aria-expanded]="openMenu() === 'manage'"
                aria-haspopup="true"
                data-testid="nav-manage-btn"
                (click)="toggleMenu('manage', $event)"
              >
                <span>{{ 'NAV.MANAGE' | transloco }}</span>
                <svg [lucideIcon]="ChevronDownIcon" [size]="14" [strokeWidth]="2" class="chev" aria-hidden="true"></svg>
              </button>

              <div
                class="menu"
                [class.open]="openMenu() === 'manage'"
                role="menu"
                data-testid="menu-manage"
                (click)="$event.stopPropagation()"
              >
                <a routerLink="/properties/mine" role="menuitem" data-testid="nav-my-properties" (click)="closeMenus()">
                  <svg [lucideIcon]="HomeIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  <span>{{ 'NAV.MY_PROPERTIES' | transloco }}</span>
                </a>
                <a routerLink="/leads" role="menuitem" data-testid="nav-leads" (click)="closeMenus()">
                  <svg [lucideIcon]="InboxIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  <span>{{ 'NAV.LEADS' | transloco }}</span>
                </a>
              </div>
            </div>
          }

          @if (isAdmin()) {
            <div class="nav-item">
              <button
                type="button"
                class="nav-btn"
                [attr.aria-expanded]="openMenu() === 'admin'"
                aria-haspopup="true"
                data-testid="nav-admin"
                (click)="toggleMenu('admin', $event)"
              >
                <svg [lucideIcon]="ShieldCheckIcon" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                <span>{{ 'NAV.ADMIN' | transloco }}</span>
                <svg [lucideIcon]="ChevronDownIcon" [size]="14" [strokeWidth]="2" class="chev" aria-hidden="true"></svg>
              </button>

              <div
                class="menu"
                [class.open]="openMenu() === 'admin'"
                role="menu"
                data-testid="menu-admin"
                (click)="$event.stopPropagation()"
              >
                <a routerLink="/admin/users" role="menuitem" data-testid="nav-admin-users" (click)="closeMenus()">
                  <svg [lucideIcon]="UsersIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  <span>{{ 'NAV.ADMIN_USERS' | transloco }}</span>
                </a>
                <a routerLink="/admin/reports" role="menuitem" data-testid="nav-admin-reports" (click)="closeMenus()">
                  <svg [lucideIcon]="FlagIcon" [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>
                  <span>{{ 'NAV.ADMIN_REPORTS' | transloco }}</span>
                </a>
              </div>
            </div>
          }

          <div class="nav-item">
            <a
              routerLink="/listings"
              [queryParams]="{ saved: 'true' }"
              class="nav-btn"
              data-testid="nav-saved"
            >
              <svg [lucideIcon]="HeartIcon" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
              <span>{{ 'NAV.SAVED' | transloco }}</span>
              @if (favoritesCount() > 0) {
                <span class="saved-count" data-testid="nav-saved-count">{{ favoritesCount() }}</span>
              }
            </a>
          </div>
        </nav>

        <div class="right">
          @if (isAuthenticated() && currentUsername()) {
            <div class="avatar-pill" data-testid="nav-user-pill">
              <span class="avatar" aria-hidden="true">{{ userInitial() }}</span>
              <span class="name">{{ currentUsername() }}</span>
            </div>
          }

          <button
            type="button"
            class="icon-btn"
            data-testid="theme-toggle"
            [attr.aria-label]="'NAV.TOGGLE_THEME_LABEL' | transloco"
            (click)="theme.toggleTheme()"
          >
            <svg
              [lucideIcon]="theme.isDark() ? MoonIcon : SunIcon"
              [size]="18"
              [strokeWidth]="1.8"
              aria-hidden="true"
            ></svg>
          </button>

          <button
            type="button"
            class="lang-btn"
            data-testid="lang-toggle"
            [attr.lang]="language.currentLang() === 'ar' ? 'en' : 'ar'"
            (click)="language.toggleLanguage()"
          >
            {{ 'NAV.TOGGLE_LANG' | transloco }}
          </button>

          @if (isAuthenticated()) {
            <button
              type="button"
              class="icon-btn flip"
              data-testid="nav-logout"
              [attr.aria-label]="'NAV.LOGOUT' | transloco"
              (click)="logout()"
            >
              <svg [lucideIcon]="LogOutIcon" [size]="18" [strokeWidth]="1.8" aria-hidden="true"></svg>
            </button>
          } @else {
            <a routerLink="/auth" class="login-btn" data-testid="nav-login">
              {{ 'NAV.LOGIN' | transloco }}
            </a>
          }
        </div>
      </div>
    </header>
  `,
  styles: `
    :host {
      display: block;
      position: sticky;
      top: 0;
      z-index: 40;
    }
    .topbar {
      padding: calc(14px + env(safe-area-inset-top)) 24px 14px;
    }
    .topbar-inner {
      max-width: 1360px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 8px;
      padding-inline: 16px 8px;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: var(--glass);
      backdrop-filter: blur(18px) saturate(140%);
      -webkit-backdrop-filter: blur(18px) saturate(140%);
      transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .topbar-inner.scrolled {
      background: var(--glass-scrolled);
      border-color: var(--line-strong);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    }
    :host-context([data-theme='light']) .topbar-inner.scrolled {
      box-shadow: 0 10px 30px rgba(11, 18, 32, 0.12);
    }
    @media (prefers-reduced-motion: reduce) {
      .topbar-inner {
        transition: none;
      }
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: var(--display);
      font-weight: 800;
      font-size: 20px;
      letter-spacing: -0.02em;
      color: var(--text);
      text-decoration: none;
      flex-shrink: 0;
    }
    .brand-mark {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      display: grid;
      place-items: center;
      background: var(--accent);
      color: var(--on-accent);
    }
    .brand small {
      font-family: 'IBM Plex Sans Arabic', sans-serif;
      font-weight: 500;
      font-size: 13px;
      color: var(--muted);
    }
    .nav {
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 4px;
      border-radius: 999px;
      background: var(--hover);
      border: 1px solid var(--line);
    }
    .nav-item {
      position: relative;
    }
    .nav-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 36px;
      padding: 0 14px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 500;
      color: var(--muted);
      background: transparent;
      border: 0;
      text-decoration: none;
      cursor: pointer;
      transition: color 0.2s, background 0.2s;
      white-space: nowrap;
    }
    .nav-btn:hover {
      color: var(--text);
    }
    .nav-btn.is-active,
    .nav-btn[aria-current='page'] {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 0 0 1px var(--line-strong);
    }
    .nav-btn .chev {
      transition: transform 0.2s;
    }
    .nav-btn[aria-expanded='true'] .chev {
      transform: rotate(180deg);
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
    .saved-count {
      font-size: 11px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      background: color-mix(in oklab, var(--accent) 18%, transparent);
      color: var(--accent);
    }
    .menu {
      position: absolute;
      top: calc(100% + 10px);
      inset-inline-start: 0;
      min-width: 230px;
      padding: 6px;
      border-radius: 16px;
      background: var(--surface);
      border: 1px solid var(--line-strong);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
      opacity: 0;
      transform: translateY(-6px);
      pointer-events: none;
      transition: opacity 0.18s, transform 0.18s;
      z-index: 50;
    }
    .menu.open {
      opacity: 1;
      transform: none;
      pointer-events: auto;
    }
    .menu a {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 14px;
      color: var(--text);
      text-decoration: none;
      transition: background 0.15s;
    }
    .menu a:hover {
      background: var(--hover);
    }
    .menu a svg {
      color: var(--muted);
    }
    .menu .count {
      margin-inline-start: auto;
      min-width: 22px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      background: var(--accent);
      color: var(--on-accent);
      font-size: 12px;
      font-weight: 600;
      display: grid;
      place-items: center;
    }
    .right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .avatar-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      height: 40px;
      padding: 4px;
      padding-inline-end: 14px;
      border-radius: 999px;
      border: 1px solid var(--line);
      font-size: 14px;
      font-weight: 500;
      color: var(--text);
    }
    .avatar {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-family: var(--display);
      font-weight: 700;
      font-size: 13px;
      background: color-mix(in oklab, var(--gold) 22%, var(--surface));
      color: var(--gold);
      border: 1px solid color-mix(in oklab, var(--gold) 40%, transparent);
    }
    .name {
      max-width: 110px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .icon-btn {
      width: 40px;
      height: 40px;
      border-radius: 999px;
      display: grid;
      place-items: center;
      color: var(--muted);
      background: transparent;
      border: 1px solid transparent;
      cursor: pointer;
      transition: background 0.2s, color 0.2s;
    }
    .icon-btn:hover {
      background: var(--hover);
      color: var(--text);
    }
    .lang-btn {
      height: 40px;
      padding: 0 14px;
      border-radius: 999px;
      font-family: 'IBM Plex Sans Arabic', sans-serif;
      font-weight: 600;
      font-size: 14px;
      color: var(--text);
      background: transparent;
      border: 1px solid var(--line);
      cursor: pointer;
      transition: background 0.2s;
    }
    .lang-btn:hover {
      background: var(--hover);
    }
    .login-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 40px;
      padding: 0 16px;
      border-radius: 999px;
      background: var(--accent);
      color: var(--on-accent);
      font-weight: 700;
      font-size: 14px;
      text-decoration: none;
      white-space: nowrap;
    }

    @media (max-width: 1180px) {
      .nav {
        display: none;
      }
    }
    @media (max-width: 720px) {
      .topbar {
        padding: calc(10px + env(safe-area-inset-top)) 12px 10px;
      }
      .avatar-pill .name,
      .brand small {
        display: none;
      }
      .avatar-pill {
        padding-inline-end: 4px;
      }
    }
  `,
})
export class NavbarComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly tokenStorage = inject(TokenStorageService);
  private readonly router = inject(Router);
  private readonly roommateMessaging = inject(RoommateMessagingService, { optional: true });
  private readonly favorites = inject(FavoritesService);

  protected readonly openMenu = signal<DropdownId>(null);
  protected readonly isScrolled = signal<boolean>(false);

  protected readonly isAuthenticated = this.tokenStorage.isAuthenticated;
  protected readonly currentUsername = this.tokenStorage.currentUsername;
  protected readonly favoritesCount = this.favorites.count;
  protected readonly roommateUnreadCount = computed(
    () => this.roommateMessaging?.unreadCount() ?? 0,
  );

  protected readonly userInitial = computed(() => {
    const name = this.currentUsername();
    return name ? name.trim().charAt(0).toUpperCase() : 'U';
  });

  // Icons
  protected readonly Building2Icon = LucideBuilding2;
  protected readonly CompassIcon = LucideCompass;
  protected readonly ChevronDownIcon = LucideChevronDown;
  protected readonly CalendarClockIcon = LucideCalendarClock;
  protected readonly HandCoinsIcon = LucideHandCoins;
  protected readonly FileSignatureIcon = LucideFileSignature;
  protected readonly WalletIcon = LucideWallet;
  protected readonly WrenchIcon = LucideWrench;
  protected readonly UserRoundIcon = LucideUserRound;
  protected readonly SparklesIcon = LucideSparkles;
  protected readonly MessageCircleIcon = LucideMessageCircle;
  protected readonly HeartIcon = LucideHeart;
  protected readonly HomeIcon = LucideHome;
  protected readonly InboxIcon = LucideInbox;
  protected readonly ShieldCheckIcon = LucideShieldCheck;
  protected readonly UsersIcon = LucideUsers;
  protected readonly FlagIcon = LucideFlag;
  protected readonly MoonIcon = LucideMoon;
  protected readonly SunIcon = LucideSun;
  protected readonly LogOutIcon = LucideLogOut;

  constructor() {
    effect(() => {
      if (this.showRoommatesNav()) {
        this.roommateMessaging?.refreshUnreadCount();
      } else {
        this.roommateMessaging?.resetUnreadState();
      }
    });

    const win = this.document.defaultView;
    if (win) {
      let rafId: number | null = null;
      const syncScroll = () => {
        rafId = null;
        this.isScrolled.set(win.scrollY > 16);
      };
      const onScroll = () => {
        if (rafId !== null) {
          return;
        }
        if (typeof win.requestAnimationFrame === 'function') {
          rafId = win.requestAnimationFrame(syncScroll);
        } else {
          syncScroll();
        }
      };
      syncScroll();
      win.addEventListener('scroll', onScroll, { passive: true });
      this.destroyRef.onDestroy(() => {
        win.removeEventListener('scroll', onScroll);
        if (rafId !== null && typeof win.cancelAnimationFrame === 'function') {
          win.cancelAnimationFrame(rafId);
        }
      });
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.openMenu() && !this.elementRef.nativeElement.contains(event.target as Node)) {
      this.openMenu.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.openMenu()) {
      this.openMenu.set(null);
    }
  }

  protected toggleMenu(id: Exclude<DropdownId, null>, event: MouseEvent): void {
    event.stopPropagation();
    this.openMenu.update((cur) => (cur === id ? null : id));
  }

  protected closeMenus(): void {
    this.openMenu.set(null);
  }

  protected isAdmin(): boolean {
    return this.isAuthenticated() && this.tokenStorage.hasRole('ADMIN');
  }

  protected canAccessViewings(): boolean {
    return (
      this.isAuthenticated() && this.tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT')
    );
  }

  protected canAccessOffers(): boolean {
    return (
      this.isAuthenticated() && this.tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT')
    );
  }

  protected canAccessMyProperties(): boolean {
    return this.isAuthenticated() && this.tokenStorage.hasRole('OWNER', 'AGENT');
  }

  protected canAccessContractsAndPayments(): boolean {
    return (
      this.isAuthenticated() &&
      this.tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT', 'ADMIN')
    );
  }

  protected canAccessMaintenance(): boolean {
    return (
      this.isAuthenticated() &&
      this.tokenStorage.hasRole('BUYER_TENANT', 'OWNER', 'AGENT', 'MAINTENANCE_STAFF', 'ADMIN')
    );
  }

  protected showActivityMenu(): boolean {
    return (
      this.canAccessViewings() ||
      this.canAccessOffers() ||
      this.canAccessContractsAndPayments() ||
      this.canAccessMaintenance()
    );
  }

  protected showRoommatesNav(): boolean {
    return this.isAuthenticated() && this.tokenStorage.hasRole('BUYER_TENANT');
  }

  protected logout(): void {
    this.closeMenus();
    this.tokenStorage.clear();
    void this.router.navigateByUrl('/listings');
  }
}
