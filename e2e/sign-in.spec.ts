import type { Page } from '@playwright/test';
import { SESSION_KEY, expect, signedOut, test } from './fixtures';
import { Api } from './helpers';

const LIGHT_PAGE = 'rgb(240, 244, 245)';
const WHITE = 'rgb(255, 255, 255)';
const MIDNIGHT = 'rgb(7, 59, 76)';
const SEA_MIST = 'rgb(205, 216, 219)';

const signInHeading = (page: Page) => page.getByRole('heading', { name: 'Sign in', level: 1 });
const teammates = (page: Page) => page.getByRole('group', { name: 'Sign in as' });

test.describe('signed out', () => {
  test.use(signedOut);
  // The request without a token is refused on purpose.
  test.use({ allowedProblems: /api 401: GET .*\/api\/organizations|status of 401/ });

  test('every address shows the sign-in screen, and keeps the address', async ({ page }) => {
    for (const address of [
      '/',
      '/organizations',
      '/contacts/1',
      '/deals',
      '/pipeline',
      '/no-such-page',
    ]) {
      await page.goto(address);
      await expect(signInHeading(page)).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(address);
    }
  });

  test('the local copy offers the made-up teammates, on a panel in the brand’s colors', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText("The team's customers and sales, in one place.")).toBeVisible();
    await expect(teammates(page).getByRole('button')).toHaveText([
      'ARAlex Rivera',
      'JLJordan Lee',
      'PNPriya Natarajan',
    ]);
    await expect(page.getByText('Local copy with sample data. No password needed.')).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveCount(0);

    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE);
    const panel = page.locator('.signin-panel');
    await expect(panel).toHaveCSS('background-color', WHITE);
    await expect(panel).toHaveCSS('width', '400px');
    await expect(panel).toHaveCSS('border-radius', '20px');
    const initials = teammates(page).locator('.signin-initials').first();
    await expect(initials).toHaveCSS('background-color', MIDNIGHT);
    await expect(initials).toHaveCSS('color', SEA_MIST);
  });

  test('the API refuses a request without a token', async ({ page }) => {
    await page.goto('/');
    await expect(signInHeading(page)).toBeVisible();
    const status = await page.evaluate(async () => (await fetch('/api/organizations')).status);
    expect(status).toBe(401);
  });

  test('signing in as Jordan Lee from /deals lands on Deals', async ({ page }) => {
    await page.goto('/deals');
    await teammates(page).getByRole('button', { name: 'Jordan Lee' }).click();
    await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/deals$/);
    await expect(page.locator('table tbody tr').first()).toBeVisible();

    // The browser is signed in as Jordan, and the menu says so.
    const name = await page.evaluate(async (key) => {
      const headers = { Authorization: `Bearer ${localStorage.getItem(key)}` };
      return ((await (await fetch('/api/me', { headers })).json()) as { name: string }).name;
    }, SESSION_KEY);
    expect(name).toBe('Jordan Lee');
    const initials = page.getByRole('button', { name: 'Jordan Lee' });
    await expect(initials).toHaveText('JL');
    await initials.click();
    const menu = page.getByRole('menu');
    await expect(menu.getByText('Jordan Lee', { exact: true })).toBeVisible();
    await expect(menu.getByText('jordan.lee@accountable.test')).toBeVisible();
  });
});

test.describe('signing out', () => {
  // A fresh browser that signs in here, so signing out leaves the saved session alone.
  test.use(signedOut);

  const signOut = async (page: Page) => {
    await page.getByRole('button', { name: 'Alex Rivera' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
  };

  test('shows the sign-in screen, and Back does not bring the data back', async ({
    page,
    request,
  }) => {
    // Signed out, the request fixture has no token, so the stand-in gives Alex's.
    const alex = await new Api(request).as('Alex Rivera');
    const { name } = await alex.organization();
    await page.goto(`/organizations?q=${encodeURIComponent(name)}`);
    await teammates(page).getByRole('button', { name: 'Alex Rivera' }).click();
    await expect(page.getByRole('link', { name, exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Deals' }).click();
    await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible();
    await signOut(page);
    await expect(signInHeading(page)).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY)).toBeNull();

    await page.goBack();
    await expect(page).toHaveURL(/\/organizations\?q=/);
    await expect(signInHeading(page)).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0);
  });

  test('a second tab of the same browser shows the sign-in screen too', async ({ page }) => {
    await page.goto('/');
    await teammates(page).getByRole('button', { name: 'Alex Rivera' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

    const second = await page.context().newPage();
    await second.goto('/pipeline');
    await expect(second.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible();

    await signOut(page);
    await expect(signInHeading(page)).toBeVisible();
    await expect(signInHeading(second)).toBeVisible();
    await expect(second.getByRole('navigation', { name: 'Sections' })).toHaveCount(0);
    await second.close();
  });
});

test('the saved session is Alex Rivera’s, and Api.as acts as another teammate', async ({
  request,
}) => {
  const alex = new Api(request);
  expect((await alex.get<{ name: string }>('/api/me')).name).toBe('Alex Rivera');
  const jordan = await alex.as('Jordan Lee');
  expect((await jordan.get<{ name: string }>('/api/me')).name).toBe('Jordan Lee');
  expect((await alex.get<{ name: string }>('/api/me')).name).toBe('Alex Rivera');
});
