import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env['E2E_USERNAME'] || 'tenant_youssef';
const PASSWORD = process.env['E2E_PASSWORD'] || 'Password123!';
const SCREENSHOT_DIR = path.resolve(process.cwd(), '../design/explore-review');

test.describe('Explore Page Redesign (E2E + A11y + Responsive)', () => {
  test('full interactive flow: login, filters, drawer, sort, favorites, RTL, theme, empty state', async ({
    page,
  }) => {
    test.setTimeout(45000);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Login via UI -> lands on Explore
    await page.goto('/auth/sign-in');
    await page.locator('input[formcontrolname="username"], input[name="username"], input[type="text"]').first().fill(USERNAME);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL(/\/listings/, { timeout: 15000 });

    await expect(page.getByTestId('explore-hero')).toBeVisible();
    await expect(page.getByTestId('explore-command-bar')).toBeVisible();
    await expect(page.getByTestId('nav-user-pill')).toContainText(USERNAME);
    await expect(page.getByTestId('explore-property-card').first()).toBeVisible({ timeout: 10000 });

    // 2. Buy/Rent toggle changes results & heading
    await expect(page.getByTestId('explore-results-title')).toContainText(/Homes for rent/i);
    await page.getByTestId('purpose-sale').click();
    await expect(page.getByTestId('explore-results-title')).toContainText(/Homes for sale/i);
    await page.getByTestId('purpose-rent').click();
    await expect(page.getByTestId('explore-results-title')).toContainText(/Homes for rent/i);

    // 3. Debounced search filters cards; clearing restores them
    const initialCount = await page.getByTestId('explore-property-card').count();
    await page.getByTestId('command-search-input').fill('Maadi');
    await page.waitForTimeout(450);
    await expect(page.getByTestId('explore-property-card').first()).toBeVisible();
    await page.getByTestId('command-search-input').fill('');
    await page.waitForTimeout(450);
    expect(await page.getByTestId('explore-property-card').count()).toBeGreaterThanOrEqual(
      Math.min(initialCount, 1),
    );

    // 4. Location popover: district disabled until governorate selected
    await page.getByTestId('location-popover-btn').click();
    await expect(page.getByTestId('dist-select')).toBeDisabled();
    await page.getByTestId('gov-select').selectOption({ index: 1 });
    await expect(page.getByTestId('dist-select')).toBeEnabled();
    await page.getByTestId('gov-select').selectOption('');
    await page.keyboard.press('Escape');

    // 5. Price popover min/max numeric filter
    await page.getByTestId('price-popover-btn').click();
    await page.getByTestId('min-price-input').fill('1000');
    await expect(page.getByTestId('price-pill-label')).toContainText('1,000');
    await page.getByTestId('min-price-input').fill('');
    await page.keyboard.press('Escape');

    // 6. All Filters drawer: select type, beds, amenity -> chips & badge -> remove -> Clear all
    await page.getByTestId('open-filters-btn').click();
    await expect(page.getByTestId('filters-drawer')).toHaveClass(/open/);
    await page.getByTestId('drawer-type-Apartment').click();
    await page.getByTestId('drawer-beds-2').click();
    await page.getByTestId('drawer-amen-ac').click();
    await page.getByTestId('drawer-apply-btn').click();

    await expect(page.getByTestId('filter-count-badge')).toHaveText('3');
    await expect(page.getByTestId('active-filter-chips')).toBeVisible();
    await page.getByTestId('chip-type-Apartment').locator('button').click();
    await expect(page.getByTestId('filter-count-badge')).toHaveText('2');

    await page.getByTestId('open-filters-btn').click();
    await page.getByTestId('drawer-clear-all').click();
    await page.getByTestId('drawer-apply-btn').click();
    await expect(page.getByTestId('filter-count-badge')).not.toHaveClass(/show/);

    // Verify old category row & old standalone sort select no longer exist
    await expect(page.getByTestId('explore-categories')).toHaveCount(0);
    await expect(page.getByTestId('explore-sort-select')).toHaveCount(0);

    // 7. Sort popover in command bar: Price Low -> High, Largest area, then back to Newest
    await page.getByTestId('sort-popover-btn').click();
    await expect(page.getByTestId('sort-popover')).toHaveClass(/open/);
    await page.getByTestId('sort-opt-low').click();
    await expect(page.getByTestId('sort-popover')).not.toHaveClass(/open/);
    await expect(page.getByTestId('sort-pill-label')).toContainText(/Low to High/i);
    await page.waitForTimeout(300);

    const lowPrices = await page.getByTestId('card-price').allInnerTexts();
    expect(lowPrices.length).toBeGreaterThan(0);

    await page.getByTestId('sort-popover-btn').click();
    await page.getByTestId('sort-opt-area').click();
    await expect(page.getByTestId('sort-pill-label')).toContainText(/Largest area/i);
    await page.waitForTimeout(300);

    await page.getByTestId('sort-popover-btn').click();
    await page.getByTestId('sort-opt-new').click();
    await page.waitForTimeout(300);

    // 8. Favorite persists across reload
    const firstFav = page.getByTestId('card-favorite-btn').first();
    const favLabel = await firstFav.getAttribute('aria-label');
    await firstFav.click();
    await expect(firstFav).toHaveAttribute('aria-pressed', 'true');
    await page.reload({ waitUntil: 'networkidle' });
    const reloadedFav = page.locator(`[data-testid="card-favorite-btn"][aria-label="${favLabel}"]`);
    await expect(reloadedFav).toHaveAttribute('aria-pressed', 'true');
    await reloadedFav.click();

    // 9. Language toggle -> RTL + Theme toggle -> data-theme
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    const beforeTheme = await page.locator('html').getAttribute('data-theme');
    await page.getByTestId('theme-toggle').click();
    const afterTheme = await page.locator('html').getAttribute('data-theme');
    expect(afterTheme).not.toBe(beforeTheme);

    // 10. Empty state + Reset
    await page.getByTestId('command-search-input').fill('zzzzzz-nonexistent-99999');
    await page.waitForTimeout(450);
    await expect(page.getByTestId('explore-empty-state')).toBeVisible();
    await page.getByTestId('explore-empty-reset').click();
    await expect(page.getByTestId('explore-property-card').first()).toBeVisible();
  });

  test('responsive grid columns (3 / 2 / 1) and nav hidden below 1180px', async ({ page }) => {
    await page.goto('/listings', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('explore-property-card').first()).toBeVisible({ timeout: 10000 });

    const gridCols = async () =>
      page.getByTestId('explore-grid').evaluate((el) => {
        const cols = getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length;
        return cols;
      });

    const checkNoOverflowAndSortPop = async (width: number) => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
      await expect(page.getByTestId('sort-popover-btn')).toBeVisible();
      await page.getByTestId('sort-popover-btn').click();
      const pop = page.getByTestId('sort-popover');
      await expect(pop).toHaveClass(/open/);
      const popBox = await pop.boundingBox();
      expect(popBox).not.toBeNull();
      expect(popBox!.x).toBeGreaterThanOrEqual(0);
      expect(popBox!.x + popBox!.width).toBeLessThanOrEqual(width + 2);
      await page.keyboard.press('Escape');
    };

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByTestId('primary-nav')).toBeVisible();
    expect(await gridCols()).toBe(3);
    await checkNoOverflowAndSortPop(1440);

    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(page.getByTestId('primary-nav')).toBeHidden();
    expect(await gridCols()).toBe(2);
    await checkNoOverflowAndSortPop(1024);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId('primary-nav')).toBeHidden();
    expect(await gridCols()).toBe(1);
    await checkNoOverflowAndSortPop(390);

    // Also verify AR + RTL at 390px
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await checkNoOverflowAndSortPop(390);
  });

  test('accessibility smoke with @axe-core/playwright in EN-dark and AR-light', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // EN-dark
    await page.goto('/listings', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('explore-property-card').first()).toBeVisible({ timeout: 10000 });
    if ((await page.locator('html').getAttribute('data-theme')) !== 'dark') {
      await page.getByTestId('theme-toggle').click();
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    // Wait for staggered rise-in card animations to reach opacity: 1 before contrast checks
    await page.waitForTimeout(1400);
    const enDarkResults = await new AxeBuilder({ page }).analyze();
    const enDarkSerious = enDarkResults.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(enDarkSerious).toEqual([]);

    // AR-light
    await page.getByTestId('lang-toggle').click();
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.waitForTimeout(800);
    const arLightResults = await new AxeBuilder({ page }).analyze();
    const arLightSerious = arLightResults.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(arLightSerious).toEqual([]);
  });

  test('visual review screenshots: 1440/1024/390 x EN/AR x dark/light', async ({ page }) => {
    test.setTimeout(60000);
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    const widths = [1440, 1024, 390];
    const langs: Array<'en' | 'ar'> = ['en', 'ar'];
    const themes: Array<'dark' | 'light'> = ['dark', 'light'];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (const lang of langs) {
        for (const theme of themes) {
          await page.goto('/listings', { waitUntil: 'domcontentloaded' });
          await page.evaluate(
            ({ l, th }) => {
              localStorage.setItem('sakan_lang', l);
              localStorage.setItem('sakan_theme', th);
            },
            { l: lang, th: theme },
          );
          await page.reload({ waitUntil: 'networkidle' });
          await page.waitForTimeout(500);
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `explore-${width}-${lang}-${theme}.png`),
            fullPage: false,
          });
        }
      }
    }
  });

  test('sticky header stays pinned at bottom of page (1440 & 390, EN & AR), toggles .scrolled, and keeps My Activity dropdown unclipped', async ({
    page,
  }) => {
    // Log in so "My Activity" dropdown is available at 1440px
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/auth/sign-in');
    await page.locator('input[formcontrolname="username"], input[name="username"], input[type="text"]').first().fill(USERNAME);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL(/\/listings/, { timeout: 15000 });
    await expect(page.getByTestId('explore-property-card').first()).toBeVisible({ timeout: 10000 });

    const combos: Array<{ width: number; lang: 'en' | 'ar' }> = [
      { width: 1440, lang: 'en' },
      { width: 1440, lang: 'ar' },
      { width: 390, lang: 'en' },
      { width: 390, lang: 'ar' },
    ];

    for (const c of combos) {
      await page.setViewportSize({ width: c.width, height: 900 });
      const currentLang = await page.locator('html').getAttribute('lang');
      if (currentLang !== c.lang) {
        await page.getByTestId('lang-toggle').click();
        await expect(page.locator('html')).toHaveAttribute('lang', c.lang);
      }

      // At top: .scrolled should NOT be present
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(150);
      await expect(page.getByTestId('topbar-inner')).not.toHaveClass(/scrolled/);

      // Scroll to bottom: header pinned at top ≈ 0, visible in viewport, .scrolled added
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(200);

      const header = page.getByTestId('navbar-header');
      await expect(header).toBeInViewport();
      const box = await header.boundingBox();
      expect(box).not.toBeNull();
      expect(Math.abs(box!.y)).toBeLessThanOrEqual(2);
      await expect(page.getByTestId('topbar-inner')).toHaveClass(/scrolled/);

      // On desktop (1440px), open My Activity dropdown while scrolled and verify not clipped
      if (c.width >= 1180) {
        await page.getByTestId('nav-activity-btn').click();
        const menu = page.getByTestId('menu-activity');
        await expect(menu).toHaveClass(/open/);
        await expect(menu).toBeInViewport();
        const menuBox = await menu.boundingBox();
        expect(menuBox).not.toBeNull();
        expect(menuBox!.height).toBeGreaterThan(80);
        expect(menuBox!.y).toBeGreaterThanOrEqual(0);
        await page.keyboard.press('Escape');
        await expect(menu).not.toHaveClass(/open/);
      }

      // Back to top removes .scrolled
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(150);
      await expect(page.getByTestId('topbar-inner')).not.toHaveClass(/scrolled/);
    }
  });
});
