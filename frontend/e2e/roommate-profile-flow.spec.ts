import { expect, test } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

function localIsoDateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

test.describe('Roommate Profile E2E (SCRUM-314)', () => {
  test('tenant completes full roommate profile create, validate, reload, edit/cancel, and Arabic RTL flow', async ({
    page,
    request,
  }) => {
    const pageErrors: string[] = [];
    const ng0701Errors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().includes('NG0701')) {
        ng0701Errors.push(msg.text());
      }
    });

    const runId = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const username = `rm_e2e_${runId}`;
    const password = process.env['E2E_PASSWORD'] || `SakanRm${runId.slice(-6)}9`;

    const registerResp = await request.post('/api/auth/register', {
      data: {
        username,
        email: `${username}@sakan.test`,
        password,
        phone: '+201012345678',
        role: 'BUYER_TENANT',
      },
    });
    expect(registerResp.status()).toBe(201);

    await page.goto('/auth/sign-in');
    await page.getByLabel(/username/i).fill(username);
    await page.getByLabel(/password/i).fill(password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/listings/);

    await expect(page.getByTestId('nav-roommates')).toBeVisible();
    await page.getByTestId('nav-roommates').click();
    await expect(page).toHaveURL(/\/roommates\/profile$/);

    await expect(page.getByTestId('roommate-profile-form')).toBeVisible();
    await expect(page.getByTestId('roommate-cancel')).toHaveCount(0);

    await page.getByTestId('roommate-submit').locator('button').click();
    await expect(page.getByText('Please select a governorate.')).toBeVisible();
    await expect(page.getByText('Minimum budget is required.')).toBeVisible();
    await expect(page.getByText('Move-in date is required.')).toBeVisible();
    await expect(page.getByTestId('roommate-profile-view')).toHaveCount(0);

    await page.getByTestId('roommate-budget-min').fill('8000');
    await page.getByTestId('roommate-budget-max').fill('5000');
    await page.getByTestId('roommate-move-in-date').fill(localIsoDateOffset(-2));
    await page.getByTestId('roommate-submit').locator('button').click();
    await expect(
      page.getByText('Maximum budget must be greater than or equal to minimum budget.'),
    ).toBeVisible();
    await expect(page.getByText('Move-in date must be today or in the future.')).toBeVisible();
    await expect(page.getByTestId('roommate-profile-view')).toHaveCount(0);

    const govSelect = page.getByTestId('roommate-governorate');
    const citySelect = page.getByTestId('roommate-city');
    await expect(govSelect.locator('option')).not.toHaveCount(1);

    await govSelect.selectOption({ index: 1 });
    await expect(citySelect).toBeEnabled();
    await expect(citySelect.locator('option')).not.toHaveCount(1);
    await citySelect.selectOption({ index: 1 });
    await expect(citySelect).not.toHaveValue('');

    await govSelect.selectOption({ index: 2 });
    await expect(citySelect).toHaveValue('');
    await expect(citySelect).toBeEnabled();
    await expect(citySelect.locator('option')).not.toHaveCount(1);
    await citySelect.selectOption({ index: 1 });
    const selectedCityName = (
      await citySelect.locator('option:checked').innerText()
    ).trim();

    await page.getByTestId('tag-SMOKER').click();
    await expect(page.getByTestId('tag-SMOKER')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('tag-NON_SMOKER').click();
    await expect(page.getByTestId('tag-SMOKER')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('tag-NON_SMOKER')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('roommate-tag-swap-notice')).toBeVisible();
    await page.getByTestId('tag-QUIET').click();
    await page.getByTestId('tag-TIDY').click();

    await page.getByTestId('roommate-currency').selectOption('EGP');
    await page.getByTestId('roommate-budget-min').fill('4000');
    await page.getByTestId('roommate-budget-max').fill('6500');
    await page.getByTestId('roommate-move-in-date').fill(localIsoDateOffset(15));
    await page.getByTestId('roommate-bio').fill('Quiet engineer looking for a clean flatshare.');
    await page.getByTestId('roommate-submit').locator('button').click();

    await expect(page.getByTestId('roommate-profile-view')).toBeVisible();
    await expect(page.getByTestId('roommate-profile-toast')).toBeVisible();
    await expect(page.getByTestId('roommate-view-city')).toContainText(selectedCityName);
    await expect(page.getByTestId('roommate-view-budget')).toContainText('EGP');
    await expect(page.getByTestId('roommate-view-budget')).toContainText('4,000');
    await expect(page.getByTestId('roommate-view-budget')).toContainText('6,500');
    await expect(page.getByTestId('roommate-view-tags')).toContainText('Non-smoker');
    await expect(page.getByTestId('roommate-view-tags')).toContainText('Quiet');
    await expect(page.getByTestId('roommate-view-tags')).toContainText('Tidy');
    await expect(page.getByTestId('roommate-view-bio')).toContainText(
      'Quiet engineer looking for a clean flatshare.',
    );

    await page.reload();
    await expect(page).toHaveURL(/\/roommates\/profile$/);
    await expect(page.getByTestId('roommate-profile-view')).toBeVisible();
    await expect(page.getByTestId('roommate-view-city')).toContainText(selectedCityName);
    await expect(page.getByTestId('roommate-view-bio')).toContainText(
      'Quiet engineer looking for a clean flatshare.',
    );

    await page.getByTestId('roommate-edit-btn').locator('button').click();
    await expect(page.getByTestId('roommate-profile-form')).toBeVisible();
    await expect(page.getByTestId('roommate-budget-min')).toHaveValue('4000');
    await expect(page.getByTestId('roommate-budget-max')).toHaveValue('6500');
    await expect(page.getByTestId('roommate-bio')).toHaveValue(
      'Quiet engineer looking for a clean flatshare.',
    );
    await expect(page.getByTestId('roommate-cancel')).toBeVisible();

    await page.getByTestId('roommate-cancel').locator('button').click();
    await expect(page.getByTestId('roommate-profile-view')).toBeVisible();
    await expect(page.getByTestId('roommate-view-budget')).toContainText('EGP');

    await page.getByTestId('roommate-edit-btn').locator('button').click();
    await page.getByTestId('roommate-currency').selectOption('USD');
    await page.getByTestId('roommate-budget-min').fill('100');
    await page.getByTestId('roommate-budget-max').fill('180');
    await page.getByTestId('roommate-bio').fill('Updated USD budget preferences.');
    await page.getByTestId('roommate-submit').locator('button').click();

    await expect(page.getByTestId('roommate-profile-view')).toBeVisible();
    await expect(page.getByTestId('roommate-profile-toast')).toBeVisible();
    await expect(page.getByTestId('roommate-view-budget')).toContainText('USD');
    await expect(page.getByTestId('roommate-view-budget')).toContainText('100');
    await expect(page.getByTestId('roommate-view-budget')).toContainText('180');
    await expect(page.getByTestId('roommate-view-bio')).toContainText(
      'Updated USD budget preferences.',
    );

    await page.getByTestId('lang-toggle').locator('button').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.getByTestId('roommate-view-city')).toContainText(/[\u0600-\u06FF]/);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(ng0701Errors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
