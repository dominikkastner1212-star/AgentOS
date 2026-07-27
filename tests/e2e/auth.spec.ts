import { expect, test } from '@playwright/test';

test('redirects an anonymous visitor from the dashboard to login', async ({ page }) => {
  await page.goto('/dashboard');

  await expect(page).toHaveURL(/\/login/);
});
