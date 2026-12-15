import type { Locator, Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { Api, choose, dialog, notification, unique } from './helpers';

// Each test starts in a fresh browser context, so nothing is saved at first.

const darkModeSwitch = (page: Page) => page.getByRole('switch', { name: 'Dark mode' });

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', mode);
}

const LIGHT_PAGE = 'rgb(240, 244, 245)';
const DARK_PAGE = 'rgb(4, 35, 46)';
const DARK_PANEL = 'rgb(0, 0, 0)';
const MIDNIGHT = 'rgb(7, 59, 76)';
const SEA_GREEN = 'rgb(6, 214, 160)';
const DARK_SEA_GREEN = 'rgb(5, 122, 92)';

const revenueLine = (page: Page) => page.locator('[data-chart="revenue"] .recharts-line-curve');

async function expectBackground(target: Locator, color: string) {
  await expect(target).toHaveCSS('background-color', color);
}

async function openDashboard(page: Page) {
  await page.goto('/');
  await expect(page.locator('[data-kpi="revenue"] .tile-value')).toBeVisible();
}

test('the app opens in light mode, with the switch off', async ({ page }) => {
  await openDashboard(page);
  await expect(darkModeSwitch(page)).not.toBeChecked();
  await expectMode(page, 'light');
  await expectBackground(page.locator('body'), LIGHT_PAGE);
  await expect(revenueLine(page)).toHaveCSS('stroke', DARK_SEA_GREEN);
});

test('turning the switch on makes every page dark, and a reload keeps it', async ({ page }) => {
  await openDashboard(page);
  await darkModeSwitch(page).check();
  await expectMode(page, 'dark');
  await expectBackground(page.locator('body'), DARK_PAGE);
  await expectBackground(page.locator('.panel').first(), DARK_PANEL);

  await page.reload();
  await expect(page.locator('[data-kpi="revenue"] .tile-value')).toBeVisible();
  await expectMode(page, 'dark');
  await expect(darkModeSwitch(page)).toBeChecked();

  await page.getByRole('link', { name: 'Pipeline' }).click();
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible();
  await expectMode(page, 'dark');
  await expect(darkModeSwitch(page)).toBeChecked();

  await page.goto('/no-such-page');
  await expect(page.getByText('Page not found')).toBeVisible();
  await expectMode(page, 'dark');
  await expect(darkModeSwitch(page)).toBeChecked();
});

test('turning the switch off goes back to light, and a reload keeps it', async ({ page }) => {
  await openDashboard(page);
  await darkModeSwitch(page).check();
  await expectMode(page, 'dark');

  await darkModeSwitch(page).uncheck();
  await expectMode(page, 'light');
  await page.reload();
  await expect(page.locator('[data-kpi="revenue"] .tile-value')).toBeVisible();
  await expectMode(page, 'light');
  await expect(darkModeSwitch(page)).not.toBeChecked();
});

test.describe('before the app loads', () => {
  // The app's own script is blocked on purpose.
  test.use({ allowedProblems: /Failed to load resource: net::ERR_FAILED/ });

  test('a page opened in dark mode is already dark', async ({ page }) => {
    await openDashboard(page);
    await darkModeSwitch(page).check();
    await expectMode(page, 'dark');

    await page.route(/\/src\/main\.tsx/, (route) => route.abort());
    await page.reload();
    await expect(page.locator('#root')).toBeEmpty();
    await expectMode(page, 'dark');
    // With no colors loaded yet, the browser draws a dark page, not a white one.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
      'dark',
    );
  });
});

test('charts, dialogs and messages follow dark mode', async ({ page, request }) => {
  const org = await new Api(request).organization(unique('Halden Optics'));
  await openDashboard(page);
  await darkModeSwitch(page).check();
  await expectMode(page, 'dark');

  await expect(revenueLine(page)).toHaveCSS('stroke', SEA_GREEN);

  await page.getByRole('button', { name: 'Add deal' }).click();
  await expectBackground(dialog(page), MIDNIGHT);
  await dialog(page).getByRole('textbox', { name: 'Name' }).fill(unique('Lens inspection'));
  await dialog(page).getByRole('textbox', { name: 'Value' }).fill('12000');
  await choose(page, 'Organization', org.name);
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expectBackground(notification(page, 'Deal added'), MIDNIGHT);
});
