import { expect, test } from '@playwright/test';

function makeFakeJwt(userId: number, username: string): string {
  const encode = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    sub: String(userId),
    username,
    roles: ['BUYER_TENANT'],
  })}.e2e-signature`;
}

test.describe('Roommate Inbox & Conversation E2E (SCRUM-362 / SKN-76)', () => {
  test('tenant views inbox unread counts, opens conversation to clear navbar badge, sends message, and switches to Arabic RTL', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const ng0701Errors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().includes('NG0701')) {
        ng0701Errors.push(msg.text());
      }
    });

    const token = makeFakeJwt(10, 'rm_msg_e2e');
    await page.addInitScript((jwt) => {
      localStorage.setItem('sakan_token', jwt);
      localStorage.setItem('sakan_roles', JSON.stringify(['BUYER_TENANT']));
    }, token);

    let unreadInConv50 = 2;
    const messagesInConv50 = [
      {
        id: 202,
        conversationId: 50,
        senderId: 22,
        body: 'Are you still looking in Maadi?',
        sentAt: '2026-12-17T11:30:00Z',
      },
      {
        id: 201,
        conversationId: 50,
        senderId: 22,
        body: 'Hi! Saw your roommate profile.',
        sentAt: '2026-12-17T11:25:00Z',
      },
    ];

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: 10, username: 'rm_msg_e2e', roles: ['BUYER_TENANT'] }),
      });
    });

    await page.route('**/api/properties**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 }),
      });
    });

    await page.route('**/api/roommates/conversations?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          content: [
            {
              id: 50,
              otherParticipantId: 22,
              lastMessage: messagesInConv50[0],
              unreadCount: unreadInConv50,
              lastMessageAt: messagesInConv50[0].sentAt,
            },
            {
              id: 51,
              otherParticipantId: 33,
              lastMessage: {
                id: 199,
                conversationId: 51,
                senderId: 10,
                body: 'Let us coordinate move-in next week.',
                sentAt: '2026-12-16T18:00:00Z',
              },
              unreadCount: 0,
              lastMessageAt: '2026-12-16T18:00:00Z',
            },
          ],
          page: 0,
          size: 20,
          totalElements: 2,
          totalPages: 1,
        }),
      });
    });

    await page.route('**/api/roommates/conversations/50/messages?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          content: messagesInConv50,
          page: 0,
          size: 50,
          totalElements: messagesInConv50.length,
          totalPages: 1,
        }),
      });
    });

    await page.route('**/api/roommates/conversations/50/read', async (route) => {
      expect(route.request().method()).toBe('PATCH');
      unreadInConv50 = 0;
      await route.fulfill({ status: 204 });
    });

    await page.route('**/api/roommates/messages', async (route) => {
      expect(route.request().method()).toBe('POST');
      const payload = route.request().postDataJSON() as { recipientId: number; body: string };
      expect(payload).toEqual({ recipientId: 22, body: 'Yes, still looking in Maadi!' });
      const created = {
        id: 203,
        conversationId: 50,
        senderId: 10,
        body: payload.body,
        sentAt: '2026-12-17T12:00:00Z',
      };
      messagesInConv50.unshift(created);
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(created),
      });
    });

    // 1. Load home page and verify navbar inbox link + unread badge
    await page.goto('/listings');
    await expect(page.getByTestId('nav-roommate-inbox')).toBeVisible();
    await expect(page.getByTestId('nav-roommate-unread-badge')).toHaveText('2');

    // 2. Navigate to Inbox and verify conversation list & unread count
    await page.getByTestId('nav-roommate-inbox').click();
    await expect(page).toHaveURL(/\/roommates\/inbox$/);
    const items = page.getByTestId('inbox-conversation-item');
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText('Tenant #22');
    await expect(items.nth(0)).toContainText('Are you still looking in Maadi?');
    await expect(items.nth(0).getByTestId('inbox-unread-badge')).toHaveText('2');
    await expect(items.nth(1)).toContainText('You:');

    // 3. Open unread conversation -> marks read and clears navbar badge
    await items.nth(0).click();
    await expect(page).toHaveURL(/\/roommates\/conversations\/50$/);
    await expect(page.getByTestId('conversation-message-item')).toHaveCount(2);
    await expect(page.getByTestId('nav-roommate-unread-badge')).toHaveCount(0);

    // 4. Blank message validation, then valid send
    await page.getByTestId('conversation-send-btn').locator('button').click();
    await expect(page.getByTestId('conversation-validation-error')).toBeVisible();

    await page.getByTestId('conversation-message-input').fill('Yes, still looking in Maadi!');
    await page.getByTestId('conversation-send-btn').locator('button').click();
    await expect(page.getByTestId('conversation-message-item')).toHaveCount(3);
    await expect(page.getByTestId('conversation-message-item').nth(2)).toContainText(
      'Yes, still looking in Maadi!',
    );

    // 5. Switch to Arabic RTL and check layout integrity
    await page.getByTestId('lang-toggle').locator('button').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.getByTestId('conversation-back-btn')).toContainText('العودة إلى الرسائل');

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(ng0701Errors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
