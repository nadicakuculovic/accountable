import type { Locator, Page } from '@playwright/test';
import { expect, signedOut, test } from './fixtures';
import { Api, choose, dialog, notification, unique } from './helpers';

// Each test starts in a fresh browser context, so no theme is saved at first.

const THEME_KEY = 'accountable-color-scheme';

const LIGHT_PAGE = 'rgb(240, 244, 245)';
const DARK_PAGE = 'rgb(4, 35, 46)';
const WHITE = 'rgb(255, 255, 255)';
const BLACK = 'rgb(0, 0, 0)';
const MIDNIGHT = 'rgb(7, 59, 76)';
const SEA_MIST = 'rgb(205, 216, 219)';
const SEA_GREEN = 'rgb(6, 214, 160)';
const DARK_SEA_GREEN = 'rgb(5, 122, 92)';

const revenueLine = (page: Page) => page.locator('[data-chart="revenue"] .recharts-line-curve');
const initialsButton = (page: Page) => page.getByRole('button', { name: 'Alex Rivera' });
const themeChoice = (page: Page) => page.getByRole('radiogroup', { name: 'Theme' });

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', mode);
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    mode === 'dark' ? DARK_PAGE : LIGHT_PAGE,
  );
}

async function expectBackground(target: Locator, color: string) {
  await expect(target).toHaveCSS('background-color', color);
}

async function openDashboard(page: Page) {
  await page.goto('/');
  await expect(page.locator('[data-kpi="revenue"] .tile-value')).toBeVisible();
}

/** Opens the menu under the initials, picks a theme and closes the menu again. */
async function pickTheme(page: Page, label: 'Light' | 'Dark' | 'System') {
  await initialsButton(page).click();
  // The radio itself is hidden: its label is what a person clicks.
  await themeChoice(page).getByText(label, { exact: true }).click();
  await expect(themeChoice(page).getByRole('radio', { name: label })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
}

async function expectChosen(page: Page, label: 'Light' | 'Dark' | 'System') {
  await initialsButton(page).click();
  await expect(themeChoice(page).getByRole('radio', { name: label })).toBeChecked();
  await page.keyboard.press('Escape');
}

test.describe('on a device set to dark', () => {
  test.use({ colorScheme: 'dark' });

  test('a new browser opens in Light, with Light chosen in the menu', async ({ page }) => {
    await openDashboard(page);
    await expectMode(page, 'light');
    await expect(revenueLine(page)).toHaveCSS('stroke', DARK_SEA_GREEN);
    await expectChosen(page, 'Light');
  });
});

test('the initials button and the chosen theme are Midnight on Sea Mist in light, and the other way in dark', async ({
  page,
}) => {
  await openDashboard(page);
  const button = initialsButton(page);
  await expect(button).toHaveText('AR');
  await expect(button).toHaveCSS('width', '38px');
  await expect(button).toHaveCSS('border-radius', '50%');
  await expect(button).toHaveCSS('font-size', '14px');
  await expect(button).toHaveCSS('font-weight', '600');
  await expectBackground(button, MIDNIGHT);
  await expect(button).toHaveCSS('color', SEA_MIST);

  await button.click();
  const chosen = themeChoice(page).locator('.mantine-SegmentedControl-indicator');
  await expectBackground(chosen, MIDNIGHT);
  await themeChoice(page).getByText('Dark', { exact: true }).click();
  await expectBackground(chosen, SEA_MIST);
  await page.keyboard.press('Escape');

  await expectBackground(button, SEA_MIST);
  await expect(button).toHaveCSS('color', MIDNIGHT);
});

test('picking Dark makes the page, a panel and the pipeline dark, and a reload keeps it', async ({
  page,
}) => {
  await openDashboard(page);
  await pickTheme(page, 'Dark');
  await expectMode(page, 'dark');
  await expectBackground(page.locator('.panel').first(), BLACK);

  await page.reload();
  await expect(page.locator('[data-kpi="revenue"] .tile-value')).toBeVisible();
  await expectMode(page, 'dark');
  await expectChosen(page, 'Dark');

  await page.getByRole('link', { name: 'Pipeline' }).click();
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible();
  await expectMode(page, 'dark');
  await expectBackground(page.locator('.deal-card').first(), BLACK);
});

test('picking Light after Dark goes back to light, and a reload keeps it', async ({ page }) => {
  await openDashboard(page);
  await pickTheme(page, 'Dark');
  await expectMode(page, 'dark');

  await pickTheme(page, 'Light');
  await expectMode(page, 'light');
  await expectBackground(page.locator('.panel').first(), WHITE);
  await page.reload();
  await expect(page.locator('[data-kpi="revenue"] .tile-value')).toBeVisible();
  await expectMode(page, 'light');
  await expectChosen(page, 'Light');
});

test('with System picked, the page follows the device both ways, without a reload', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openDashboard(page);
  await pickTheme(page, 'System');
  await expectMode(page, 'light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expectMode(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expectMode(page, 'light');

  // The choice is saved, and a reload on a dark device opens dark.
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe('auto');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expectMode(page, 'dark');
  await expectChosen(page, 'System');
});

test.describe('before the app loads', () => {
  // The app's own script is blocked on purpose.
  test.use({ allowedProblems: /Failed to load resource: net::ERR_FAILED/ });

  async function reloadWithoutTheApp(page: Page) {
    await page.route(/\/src\/main\.tsx/, (route) => route.abort());
    await page.reload();
    await expect(page.locator('#root')).toBeEmpty();
  }

  async function expectDarkBeforeTheApp(page: Page) {
    await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
    // With no colors loaded yet, the browser draws a dark page, not a white one.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
      'dark',
    );
  }

  test('with Dark saved, the page is already dark', async ({ page }) => {
    await openDashboard(page);
    await pickTheme(page, 'Dark');
    await reloadWithoutTheApp(page);
    await expectDarkBeforeTheApp(page);
  });

  test('with System saved and a dark device, the page is already dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openDashboard(page);
    await pickTheme(page, 'System');
    await page.emulateMedia({ colorScheme: 'dark' });
    await reloadWithoutTheApp(page);
    await expectDarkBeforeTheApp(page);
  });
});

test.describe('signed out', () => {
  test.use(signedOut);

  test('the sign-in screen follows the saved theme too', async ({ page }) => {
    await page.goto('/');
    await page.evaluate((key) => localStorage.setItem(key, 'dark'), THEME_KEY);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible();
    await expectMode(page, 'dark');
    await expectBackground(page.locator('.signin-panel'), BLACK);
  });
});

test('charts, dialogs and messages follow dark mode', async ({ page, request }) => {
  const org = await new Api(request).organization(unique('Halden Optics'));
  await openDashboard(page);
  await pickTheme(page, 'Dark');
  await expectMode(page, 'dark');

  await expect(revenueLine(page)).toHaveCSS('stroke', SEA_GREEN);

  // The top bar's menus are Midnight, like every other menu and dropdown.
  await page.getByRole('combobox', { name: 'Search' }).fill(org.name);
  // The listbox sits on the dropdown, which has the color.
  await expect(page.getByRole('listbox')).toBeVisible();
  await expectBackground(page.locator('.search-dropdown'), MIDNIGHT);
  await page.keyboard.press('Escape');
  await initialsButton(page).click();
  await expectBackground(page.getByRole('menu'), MIDNIGHT);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Add deal' }).click();
  await expectBackground(dialog(page), MIDNIGHT);
  await dialog(page).getByRole('textbox', { name: 'Name' }).fill(unique('Lens inspection'));
  await dialog(page).getByRole('textbox', { name: 'Value' }).fill('12000');
  await choose(page, 'Organization', org.name);
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expectBackground(notification(page, 'Deal added'), MIDNIGHT);
});
