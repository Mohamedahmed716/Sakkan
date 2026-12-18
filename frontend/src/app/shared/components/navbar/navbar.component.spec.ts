import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { NavbarComponent } from './navbar.component';
import { LanguageService } from '../../../core/services/language.service';
import { ThemeService } from '../../../core/services/theme.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import { RoommateMessagingService } from '../../../features/roommates/services/roommate-messaging.service';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;
  let languageService: LanguageService;
  let themeService: ThemeService;
  let tokenStorage: TokenStorageService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [
        NavbarComponent,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              APP: { TITLE: 'Sakan' },
              NAV: {
                LISTINGS: 'Listings',
                AGENTS: 'Agents',
                VIEWINGS: 'Viewings',
                MY_PROPERTIES: 'My Properties',
                CONTRACTS: 'Contracts',
                PAYMENTS: 'Payments',
                MAINTENANCE: 'Maintenance',
                ROOMMATES: 'Roommates',
                ROOMMATE_SUGGESTIONS: 'Suggested Matches',
                ROOMMATE_INBOX: 'Messages',
                ROOMMATE_UNREAD_ARIA: '{{count}} unread roommate messages',
                ADMIN: 'Admin',
                LOGIN: 'Sign In',
                LOGOUT: 'Sign Out',
                TOGGLE_LANG: 'العربية',
                TOGGLE_THEME_DARK: 'Dark',
                TOGGLE_THEME_LIGHT: 'Light',
                TOGGLE_THEME_LABEL: 'Toggle color theme',
              },
            },
            ar: {
              APP: { TITLE: 'سكن' },
              NAV: {
                LISTINGS: 'العقارات',
                AGENTS: 'الوكلاء',
                VIEWINGS: 'المعاينات',
                MY_PROPERTIES: 'عقاراتي',
                CONTRACTS: 'العقود',
                PAYMENTS: 'الدفعات',
                MAINTENANCE: 'الصيانة',
                ROOMMATES: 'شركاء السكن',
                ROOMMATE_SUGGESTIONS: 'التوافقات المقترحة',
                ROOMMATE_INBOX: 'الرسائل',
                ROOMMATE_UNREAD_ARIA: '{{count}} رسائل غير مقروءة من شركاء السكن',
                ADMIN: 'الإدارة',
                LOGIN: 'تسجيل الدخول',
                LOGOUT: 'تسجيل الخروج',
                TOGGLE_LANG: 'English',
                TOGGLE_THEME_DARK: 'داكن',
                TOGGLE_THEME_LIGHT: 'فاتح',
                TOGGLE_THEME_LABEL: 'تبديل وضع الألوان',
              },
            },
          },
          translocoConfig: {
            availableLangs: ['en', 'ar'],
            defaultLang: 'en',
          },
        }),
      ],
      providers: [provideRouter([]), LanguageService, ThemeService, TokenStorageService],
    }).compileComponents();

    languageService = TestBed.inject(LanguageService);
    themeService = TestBed.inject(ThemeService);
    tokenStorage = TestBed.inject(TokenStorageService);
    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render listings link by default and show viewings link only for BUYER_TENANT, OWNER, or AGENT', () => {
    expect(fixture.nativeElement.innerHTML).toContain('/listings');
    const navAgents = fixture.nativeElement.querySelector('[data-testid="nav-agents"]');
    expect(navAgents).toBeTruthy();
    expect(navAgents.getAttribute('href')).toBe('/agents');
    expect(fixture.nativeElement.querySelector('[data-testid="nav-viewings"]')).toBeNull();

    tokenStorage.saveToken('admin-jwt');
    tokenStorage.saveRole('ADMIN');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-viewings"]')).toBeNull();

    tokenStorage.saveRole('MAINTENANCE_STAFF');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-viewings"]')).toBeNull();

    tokenStorage.saveRole('BUYER_TENANT');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-viewings"]')).toBeTruthy();

    tokenStorage.saveRole('OWNER');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-viewings"]')).toBeTruthy();
  });

  it('should render my properties link only when authenticated as OWNER or AGENT and hide it for BUYER_TENANT, ADMIN, or users without those roles', () => {
    expect(fixture.nativeElement.querySelector('[data-testid="nav-my-properties"]')).toBeNull();

    tokenStorage.saveToken('user-jwt');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-my-properties"]')).toBeNull();

    tokenStorage.saveRole('BUYER_TENANT');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-my-properties"]')).toBeNull();

    tokenStorage.saveRole('ADMIN');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-my-properties"]')).toBeNull();

    tokenStorage.saveRole('OWNER');
    fixture.detectChanges();
    const navProperties = fixture.nativeElement.querySelector('[data-testid="nav-my-properties"]');
    expect(navProperties).toBeTruthy();
    expect(navProperties.getAttribute('href')).toBe('/properties/mine');

    tokenStorage.saveRole('AGENT');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-my-properties"]')).toBeTruthy();
  });

  it('should hide admin link for non-admin users and display it when role is ADMIN', () => {
    expect(fixture.nativeElement.querySelector('[data-testid="nav-admin"]')).toBeNull();

    tokenStorage.saveToken('admin-jwt');
    tokenStorage.saveRole('ADMIN');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="nav-admin"]')).toBeTruthy();
  });

  it('should show maintenance link for all five authenticated roles including MAINTENANCE_STAFF and hide when signed out', () => {
    expect(fixture.nativeElement.querySelector('[data-testid="nav-maintenance"]')).toBeNull();

    tokenStorage.saveToken('user-jwt');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-maintenance"]')).toBeNull();

    for (const role of ['BUYER_TENANT', 'OWNER', 'AGENT', 'MAINTENANCE_STAFF', 'ADMIN'] as const) {
      tokenStorage.saveRole(role);
      fixture.detectChanges();
      const link = fixture.nativeElement.querySelector('[data-testid="nav-maintenance"]');
      expect(link, role).toBeTruthy();
      expect(link.getAttribute('href'), role).toBe('/maintenance');
    }
  });

  it('should show contracts and payments links for BUYER_TENANT, OWNER, AGENT, ADMIN and hide for MAINTENANCE_STAFF and logged-out users', () => {
    expect(fixture.nativeElement.querySelector('[data-testid="nav-contracts"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-payments"]')).toBeNull();

    tokenStorage.saveToken('user-jwt');
    tokenStorage.saveRole('MAINTENANCE_STAFF');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-contracts"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-payments"]')).toBeNull();

    for (const role of ['BUYER_TENANT', 'OWNER', 'AGENT', 'ADMIN'] as const) {
      tokenStorage.saveRole(role);
      fixture.detectChanges();
      const contractsLink = fixture.nativeElement.querySelector('[data-testid="nav-contracts"]');
      const paymentsLink = fixture.nativeElement.querySelector('[data-testid="nav-payments"]');
      expect(contractsLink, role).toBeTruthy();
      expect(contractsLink.getAttribute('href'), role).toBe('/contracts');
      expect(paymentsLink, role).toBeTruthy();
      expect(paymentsLink.getAttribute('href'), role).toBe('/payments');
    }
  });

  it('should show roommates link only for BUYER_TENANT and hide for anonymous and non-tenant roles', () => {
    expect(fixture.nativeElement.querySelector('[data-testid="nav-roommates"]')).toBeNull();

    tokenStorage.saveToken('user-jwt');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-roommates"]')).toBeNull();

    for (const role of ['OWNER', 'AGENT', 'MAINTENANCE_STAFF', 'ADMIN'] as const) {
      tokenStorage.saveRole(role);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-testid="nav-roommates"]'), role).toBeNull();
    }

    tokenStorage.saveRole('BUYER_TENANT');
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('[data-testid="nav-roommates"]');
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('/roommates/profile');

    const inboxLink = fixture.nativeElement.querySelector('[data-testid="nav-roommate-inbox"]');
    expect(inboxLink).toBeTruthy();
    expect(inboxLink.getAttribute('href')).toBe('/roommates/inbox');
  });

  it('should display and reactively update the roommate unread badge for BUYER_TENANT', () => {
    const messagingService = TestBed.inject(RoommateMessagingService);
    const unreadSignal = (messagingService as unknown as { unreadCount: ReturnType<typeof signal<number>> }).unreadCount;

    tokenStorage.saveToken('tenant-jwt');
    tokenStorage.saveRole('BUYER_TENANT');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="nav-roommate-unread-badge"]')).toBeNull();

    unreadSignal.set(4);
    fixture.detectChanges();
    const badge = fixture.nativeElement.querySelector('[data-testid="nav-roommate-unread-badge"]');
    expect(badge).toBeTruthy();
    expect(badge.textContent.trim()).toBe('4');

    unreadSignal.set(120);
    fixture.detectChanges();
    expect(
      fixture.nativeElement
        .querySelector('[data-testid="nav-roommate-unread-badge"]')
        ?.textContent?.trim(),
    ).toBe('99+');

    unreadSignal.set(0);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="nav-roommate-unread-badge"]')).toBeNull();
  });

  it('should toggle language when the language switch button is clicked', () => {
    const toggleSpy = vi.spyOn(languageService, 'toggleLanguage');
    const langBtn = fixture.nativeElement.querySelector(
      '[data-testid="lang-toggle"]',
    ) as HTMLButtonElement;

    expect(langBtn).toBeTruthy();
    langBtn.click();

    expect(toggleSpy).toHaveBeenCalledTimes(1);
    expect(languageService.currentLang()).toBe('ar');
  });

  it('should toggle theme when the theme switch button is clicked', () => {
    const toggleSpy = vi.spyOn(themeService, 'toggleTheme');
    const initialDark = themeService.isDark();
    const themeBtn = fixture.nativeElement.querySelector(
      '[data-testid="theme-toggle"]',
    ) as HTMLButtonElement;

    expect(themeBtn).toBeTruthy();
    themeBtn.click();

    expect(toggleSpy).toHaveBeenCalledTimes(1);
    expect(themeService.isDark()).toBe(!initialDark);
  });

  it('opens dropdown on click and closes on outside click and Escape', () => {
    tokenStorage.saveToken('fake-jwt');
    tokenStorage.saveRoles(['BUYER_TENANT']);
    fixture.detectChanges();

    const actBtn = fixture.nativeElement.querySelector(
      '[data-testid="nav-activity-btn"]',
    ) as HTMLButtonElement;
    const actMenu = fixture.nativeElement.querySelector(
      '[data-testid="menu-activity"]',
    ) as HTMLElement;

    expect(actBtn.getAttribute('aria-expanded')).toBe('false');
    actBtn.click();
    fixture.detectChanges();
    expect(actBtn.getAttribute('aria-expanded')).toBe('true');
    expect(actMenu.classList.contains('open')).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(actBtn.getAttribute('aria-expanded')).toBe('false');

    actBtn.click();
    fixture.detectChanges();
    expect(actMenu.classList.contains('open')).toBe(true);

    document.body.click();
    fixture.detectChanges();
    expect(actMenu.classList.contains('open')).toBe(false);
  });

  it('toggles .scrolled class on topbar-inner when window scrolls past 16px and back to top', async () => {
    const inner = fixture.nativeElement.querySelector('[data-testid="topbar-inner"]') as HTMLElement;
    expect(inner.classList.contains('scrolled')).toBe(false);

    Object.defineProperty(window, 'scrollY', { value: 48, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((r) => setTimeout(r, 30));
    fixture.detectChanges();
    expect(inner.classList.contains('scrolled')).toBe(true);

    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((r) => setTimeout(r, 30));
    fixture.detectChanges();
    expect(inner.classList.contains('scrolled')).toBe(false);
  });

  it('should contain zero physical directional Tailwind classes in navbar template', () => {
    const allElements = fixture.nativeElement.querySelectorAll('*');
    allElements.forEach((el: Element) => {
      const cls = el.getAttribute('class') ?? '';
      expect(cls).not.toMatch(
        /\b(ml-|mr-|pl-|pr-|text-left|text-right|left-|right-|border-l|border-r)/,
      );
    });
  });
});
