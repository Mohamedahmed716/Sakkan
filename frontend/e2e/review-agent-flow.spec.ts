import { expect, test } from '@playwright/test';

test.describe('SCRUM-277 tenant review flow', () => {
  test('tenant rates an agent for a completed viewing once', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('sakan_token', 'e2e.token.value');
      localStorage.setItem('sakan_roles', JSON.stringify(['BUYER_TENANT']));
    });

    await page.route('**/api/viewings/my**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          content: [
            {
              id: 441,
              slotId: 1,
              propertyId: 51,
              buyerId: 9,
              status: 'COMPLETED',
              notes: null,
              createdAt: '2026-12-01T10:00:00Z',
              updatedAt: '2026-12-02T10:00:00Z',
              slotStartTime: '2026-12-02T10:00:00Z',
              slotEndTime: '2026-12-02T11:00:00Z',
              propertyTitle: 'Test apartment',
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        }),
      });
    });
    await page.route('**/api/reviews/my/viewings', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await page.route('**/api/reviews', async (route) => {
      expect(route.request().method()).toBe('POST');
      expect(route.request().postDataJSON()).toEqual({
        viewingId: 441,
        rating: 5,
        comment: 'Clear and helpful',
      });
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: 900, viewingId: 441, rating: 5 }),
      });
    });

    await page.goto('/viewings');
    const prompt = page.getByTestId('review-prompt-441');
    await expect(prompt).toBeVisible();
    await prompt.click();
    await page.getByTestId('review-rating-5').click();
    await page.getByTestId('review-comment').fill('Clear and helpful');
    await page.getByTestId('review-submit').click();
    await expect(page.getByRole('status')).toContainText(/thank you/i);
    await expect(page.getByTestId('review-prompt-441')).toHaveCount(0);
  });
});
