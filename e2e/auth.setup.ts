import { SESSION_KEY, expect, test as setup } from './fixtures';
import { SESSION_FILE } from './playwright.config';

setup('sign in as Alex Rivera on the sign-in screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible();
  await page
    .getByRole('group', { name: 'Sign in as' })
    .getByRole('button', { name: 'Alex Rivera' })
    .click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

  // The saved session holds the session's key and nothing else, so a test that reads the
  // theme from local storage starts with none.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([SESSION_KEY]);
  await page.context().storageState({ path: SESSION_FILE });
});
