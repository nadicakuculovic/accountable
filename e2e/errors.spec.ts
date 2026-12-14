import { test, expect } from './fixtures';

// The errors these tests cause on purpose are allowed in this file only.
test.use({
  allowedProblems:
    /api 404: GET .*\/api\/deals\/999999|Failed to load resource: .* 404|api request failed: GET .*\/api\/|Failed to load resource: net::ERR_CONNECTION_REFUSED/,
});

// Only the API: a plain **/api/** would also match Vite's own files under /src/api/.
const API = (url: URL) => url.pathname.startsWith('/api/');

test("a deal that doesn't exist says so, with a link back", async ({ page }) => {
  await page.goto('/deals/999999');
  await expect(page.getByText("This deal doesn't exist. It may have been deleted.")).toBeVisible();
  await page.getByRole('link', { name: 'Back to deals' }).click();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible();
});

test('when the server is out of reach, the message and Retry appear, and Retry recovers', async ({
  page,
}) => {
  await page.route(API, (route) => route.abort('connectionrefused'));
  await page.goto('/organizations');
  await expect(
    page.getByText("Can't reach the Accountable server. Check that it's running, then try again."),
  ).toBeVisible();
  const retry = page.getByRole('button', { name: 'Retry' });
  await retry.click();
  await expect(
    page.getByText("Can't reach the Accountable server.", { exact: false }),
  ).toBeVisible();

  await page.unroute(API);
  await retry.click();
  await expect(page.locator('table tbody tr').first()).toBeVisible();
  await expect(page.getByText("Can't reach the Accountable server.", { exact: false })).toHaveCount(
    0,
  );
});

test('the dashboard says so too, and recovers', async ({ page }) => {
  await page.route(API, (route) => route.abort('connectionrefused'));
  await page.goto('/');
  await expect(
    page.getByText("Can't reach the Accountable server.", { exact: false }),
  ).toBeVisible();
  await page.unroute(API);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('[data-kpi="revenue"]')).toBeVisible();
});
