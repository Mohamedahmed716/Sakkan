import { expect, test } from '@playwright/test';

const AGENTS_PAGE_0 = {
  content: [
    {
      id: 7,
      username: 'agent_karim',
      phone: '+201012345678',
      averageRating: 4.9,
      reviewCount: 12,
    },
    {
      id: 8,
      username: 'agent_mona',
      phone: null,
      averageRating: 3.5,
      reviewCount: 2,
    },
  ],
  page: 0,
  size: 12,
  totalElements: 14,
  totalPages: 2,
};

const AGENTS_PAGE_1 = {
  content: [
    {
      id: 9,
      username: 'agent_zero',
      phone: null,
      averageRating: 0,
      reviewCount: 0,
    },
  ],
  page: 1,
  size: 12,
  totalElements: 14,
  totalPages: 2,
};

const AGENT_PROFILE_7 = {
  id: 7,
  username: 'agent_karim',
  phone: '+201012345678',
  averageRating: 4.9,
  reviewCount: 12,
  reviews: {
    content: [
      {
        id: 201,
        reviewerId: 33,
        reviewerName: 'nadia',
        rating: 5,
        comment: 'Clear communication and punctual viewing.',
        createdAt: '2026-12-10T10:00:00Z',
      },
    ],
    page: 0,
    size: 10,
    totalElements: 1,
    totalPages: 1,
  },
};

test.describe('Agents Directory & Agent Profile module', () => {
  test('browses directory with sort, min-rating filter, pagination, and visits agent profile', async ({
    page,
  }) => {
    await page.route('**/api/agents**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/agents/7') {
        await route.fulfill({ json: AGENT_PROFILE_7 });
        return;
      }
      if (url.searchParams.get('minRating') === '4') {
        await route.fulfill({
          json: {
            content: [AGENTS_PAGE_0.content[0]],
            page: 0,
            size: 12,
            totalElements: 1,
            totalPages: 1,
          },
        });
        return;
      }
      if (url.searchParams.get('page') === '1') {
        await route.fulfill({ json: AGENTS_PAGE_1 });
        return;
      }
      await route.fulfill({ json: AGENTS_PAGE_0 });
    });

    await page.goto('/agents');

    await expect(page.getByTestId('agent-card')).toHaveCount(2);
    await expect(page.getByTestId('agent-card').first()).toContainText('agent_karim');
    await expect(page.getByTestId('agent-card').first()).toContainText('4.90');

    await page.getByTestId('agents-next-btn').click();
    await expect(page.getByTestId('agent-card')).toHaveCount(1);
    await expect(page.getByTestId('agent-card').first()).toContainText('agent_zero');

    await page.getByTestId('agents-min-rating-select').selectOption('4');
    await expect(page.getByTestId('agent-card')).toHaveCount(1);
    await expect(page.getByTestId('agent-card').first()).toContainText('agent_karim');

    await page.getByTestId('agents-sort-select').selectOption('reviews,desc');
    await expect(page.getByTestId('agent-card').first()).toContainText('agent_karim');

    await page.getByTestId('agent-card-link').first().click();
    await expect(page).toHaveURL(/\/agents\/7/);
    await expect(page.getByTestId('agent-profile-username')).toHaveText('agent_karim');
    await expect(page.getByTestId('agent-profile-rating')).toHaveText('4.90');
    await expect(page.getByTestId('agent-review-card')).toHaveCount(1);
    await expect(page.getByTestId('agent-review-card').first()).toContainText('nadia');
  });

  test('renders empty states for directory, 404 profile, and Arabic RTL toggle', async ({
    page,
  }) => {
    await page.route('**/api/agents**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/agents/999') {
        await route.fulfill({ status: 404, json: { status: 404, detail: 'Agent 999 not found' } });
        return;
      }
      await route.fulfill({
        json: { content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 },
      });
    });

    await page.goto('/agents');
    await expect(page.getByTestId('agents-empty')).toBeVisible();

    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('دليل الوكلاء');

    await page.goto('/agents/999');
    await expect(page.getByTestId('agent-profile-not-found')).toBeVisible();
  });

  test('navigates from listing detail page to the assigned agent profile', async ({ page }) => {
    await page.route('**/api/properties/101', async (route) => {
      await route.fulfill({
        json: {
          id: 101,
          ownerId: 10,
          agentId: 7,
          title: 'Maadi Degla Apartment',
          description: 'Sunny corner flat.',
          purpose: 'RENT',
          propertyTypeId: 1,
          locationId: 10,
          price: 18000,
          currency: 'EGP',
          bedrooms: 3,
          bathrooms: 2,
          areaSqm: 160,
          amenityIds: [],
          status: 'PUBLISHED',
          createdAt: '2026-12-01T10:00:00Z',
          contactPhone: '+201012345678',
        },
      });
    });
    await page.route('**/api/properties/101/images', async (route) => {
      await route.fulfill({ json: [] });
    });
    await page.route('**/api/properties/101/slots', async (route) => {
      await route.fulfill({ json: [] });
    });
    await page.route('**/api/locations/**', async (route) => {
      await route.fulfill({ json: [] });
    });
    await page.route('**/api/property-types', async (route) => {
      await route.fulfill({ json: [{ id: 1, code: 'APARTMENT', nameEn: 'Apartment', nameAr: 'شقة' }] });
    });
    await page.route('**/api/amenities', async (route) => {
      await route.fulfill({ json: [] });
    });
    await page.route('**/api/agents/7**', async (route) => {
      await route.fulfill({ json: AGENT_PROFILE_7 });
    });

    await page.goto('/listings/101');
    await expect(page.getByTestId('detail-agent-link')).toBeVisible();
    await page.getByTestId('detail-agent-link').click();

    await expect(page).toHaveURL(/\/agents\/7/);
    await expect(page.getByTestId('agent-profile-username')).toHaveText('agent_karim');
  });
});
