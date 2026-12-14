import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures';
import { Api, search, unique } from './helpers';

const root = fileURLToPath(new URL('..', import.meta.url));
const dbPath = join(root, 'e2e', '.data', 'e2e.db');

test('reset brings the sample data back while the app runs', async ({ page, request }) => {
  const api = new Api(request);
  const name = unique('Temporary Traders');
  await api.organization(name);
  await page.goto('/organizations');
  await search(page, 'organizations', name);
  await expect(page.getByRole('link', { name, exact: true })).toBeVisible();

  const output = execSync('uv run python -m accountable.seed', {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DB_PATH: dbPath },
    encoding: 'utf-8',
  });
  expect(output).toContain(
    'to the sample data: 20 organizations, 60 contacts, 80 deals and 250 activities',
  );

  await page.reload();
  await expect(page.getByText(`No organizations match “${name}”`)).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.table-range')).toHaveText('1–20 of 20');
  await expect(page.getByRole('link', { name: 'Northgale Software', exact: true })).toBeVisible();
});
