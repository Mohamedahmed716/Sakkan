import { expect, test } from '@playwright/test';

function tokenFor(id: number, role: string): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: String(id), roles: [role] })}.sig`;
}

test('a signed-in user reports a listing and an admin reviews open reports', async ({ page }) => {
  const listing = { id: 42, ownerId: 10, title: 'Garden flat', description: 'A flat', purpose: 'RENT',
    propertyTypeId: 1, locationId: 10, price: 12000, currency: 'EGP', bedrooms: 2, bathrooms: 1,
    areaSqm: 90, amenityIds: [], status: 'PUBLISHED', createdAt: '2026-12-10T10:00:00Z' };
  const reports: Array<{ id: number; propertyId: number; propertyTitle: string; reporterId: number;
    reason: string; status: string; createdAt: string }> = [];
  await page.addInitScript(({ jwt }) => {
    if (!localStorage.getItem('sakan_token')) {
      localStorage.setItem('sakan_token', jwt);
      localStorage.setItem('sakan_roles', JSON.stringify(['BUYER_TENANT']));
    }
  }, { jwt: tokenFor(99, 'BUYER_TENANT') });
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/api/properties/42') return route.fulfill({ json: listing });
    if (url.pathname === '/api/reports' && request.method() === 'POST') {
      const body = request.postDataJSON() as { propertyId: number; reason: string };
      const report = { id: reports.length + 1, propertyId: body.propertyId, propertyTitle: listing.title,
        reporterId: 99, reason: body.reason, status: 'OPEN', createdAt: '2026-12-10T10:00:00Z' };
      reports.push(report);
      return route.fulfill({ status: 201, json: report });
    }
    if (url.pathname === '/api/admin/reports') {
      expect(url.searchParams.get('status')).toBe('OPEN');
      const content = reports.filter((report) => report.status === 'OPEN');
      return route.fulfill({ json: { content, page: 0, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0 } });
    }
    const action = url.pathname.match(/^\/api\/admin\/reports\/(\d+)\/(dismiss|remove)$/);
    if (action && request.method() === 'PATCH') {
      const report = reports.find((item) => item.id === Number(action[1]));
      if (!report) return route.fulfill({ status: 404 });
      report.status = action[2] === 'dismiss' ? 'DISMISSED' : 'REMOVED';
      return route.fulfill({ json: report });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto('/listings/42');
  await page.getByTestId('report-listing-open').click();
  await expect(page.getByTestId('report-reason')).toHaveAttribute('required', '');
  await page.getByTestId('report-reason').fill('The photos do not match the listing.');
  await page.getByTestId('report-submit').click();
  await expect(page.getByTestId('report-success')).toBeVisible();
  expect(reports[0].propertyId).toBe(42);

  await page.evaluate(({ jwt }) => {
    localStorage.setItem('sakan_token', jwt);
    localStorage.setItem('sakan_roles', JSON.stringify(['ADMIN']));
  }, { jwt: tokenFor(1, 'ADMIN') });
  await page.goto('/admin/reports');
  await expect(page.getByTestId('report-row')).toContainText('The photos do not match the listing.');
  await page.getByTestId('dismiss-report-1').click();
  await expect(page.getByTestId('empty-state')).toBeVisible();

  reports.push({ id: 2, propertyId: 42, propertyTitle: 'Garden flat', reporterId: 88,
    reason: 'Another report', status: 'OPEN', createdAt: '2026-12-10T10:00:00Z' });
  await page.reload();
  await page.getByTestId('remove-report-2').click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  expect(reports[1].status).toBe('OPEN');
  await page.getByTestId('confirm-remove').click();
  await expect(page.getByTestId('empty-state')).toBeVisible();
  expect(reports[1].status).toBe('REMOVED');
});
