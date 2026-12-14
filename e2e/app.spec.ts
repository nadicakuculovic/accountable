import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { search } from './helpers';

const nav = (page: Page) => page.getByRole('navigation', { name: 'Sections' });

async function expectCurrent(page: Page, section: string) {
  await expect(nav(page).getByRole('link', { name: section })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(nav(page).locator('[aria-current="page"]')).toHaveCount(1);
}

test('opening the app lands on the dashboard, filled with sample data', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expectCurrent(page, 'Dashboard');

  for (const tile of ['revenue', 'deals', 'open', 'expected']) {
    await expect(page.locator(`[data-kpi="${tile}"] .tile-value`)).toHaveText(/^\$?[1-9][\d,]*$/);
  }
  await expect(page.locator('[data-kpi="open"] .tile-sub')).toHaveText(/^\d+ open deals$/);
  // The strip shows the four open stages.
  await expect(
    page.getByRole('region', { name: 'Open pipeline by stage' }).locator('.pstrip-seg'),
  ).toHaveCount(4);
  // The line chart draws a line, and the bar chart has bars.
  await expect(page.locator('[data-chart="revenue"] .recharts-line-curve')).toHaveAttribute(
    'd',
    /M.+L.+/,
  );
  expect(
    await page.locator('[data-chart="deals"] .recharts-bar-rectangle').count(),
  ).toBeGreaterThan(6);
  // The funnel runs from New to Won, each with deals.
  const funnel = page.getByRole('list', { name: 'Funnel' }).getByRole('listitem');
  await expect(funnel).toHaveCount(5);
  for (const row of await funnel.all()) await expect(row).toContainText(/[1-9]\d* deals?, \d+%/);
  await expect(
    page.getByRole('region', { name: 'Overdue' }).getByRole('listitem').first(),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Due soon' }).getByRole('listitem').first(),
  ).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem'),
  ).toHaveCount(10);
});

test('each section shows sample records, and the navigation marks where you are', async ({
  page,
}) => {
  await page.goto('/');
  for (const [section, plural, sample] of [
    ['Organizations', 'organizations', 'Northgale Software'],
    ['Contacts', 'contacts', 'Imogen Hartley'],
    ['Deals', 'deals', 'Library checkout kiosks'],
  ] as const) {
    await nav(page).getByRole('link', { name: section }).click();
    await expect(page.getByRole('heading', { name: section, level: 1 })).toBeVisible();
    await expectCurrent(page, section);
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    await expect(page.locator('.table-range')).toHaveText(/^1–(20|25) of \d{2,}$/);
    await search(page, plural, sample);
    await expect(page.getByRole('link', { name: sample, exact: true }).first()).toBeVisible();
  }

  await nav(page).getByRole('link', { name: 'Pipeline' }).click();
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible();
  await expectCurrent(page, 'Pipeline');
  for (const stage of ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']) {
    const column = page.getByRole('region', { name: stage, exact: true });
    await expect(column.locator('[data-deal-id]').first()).toBeVisible();
  }

  // A record's page keeps its section marked.
  await page.goto('/organizations');
  await page.getByRole('link', { name: 'Northgale Software', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Northgale Software' })).toBeVisible();
  await expectCurrent(page, 'Organizations');
});
