import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { Api, isoDay, unique } from './helpers';

const money = (text: string) => Number(text.replace(/[$,]/g, ''));
const tileValue = async (page: Page, key: string) =>
  (await page.locator(`[data-kpi="${key}"] .tile-value`).innerText()).trim();
const group = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('follow-ups due today are due soon, yesterday is overdue, and "Mark done" removes them', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const org = await api.organization(unique('Ashby Print'));
  const contact = await api.contact(unique('Lea Moreno'), { organization_id: org.id });
  const today = unique('Call back about the proof');
  const yesterday = unique('Send the paper samples');
  await api.activity({
    logged_on: 'contact',
    contact_id: contact.id,
    description: today,
    follow_up_date: isoDay(0),
  });
  await api.activity({
    logged_on: 'contact',
    contact_id: contact.id,
    description: yesterday,
    follow_up_date: isoDay(-1),
  });

  await page.goto('/');
  await expect(
    group(page, 'Due soon').getByRole('listitem').filter({ hasText: today }),
  ).toContainText('Today');
  await expect(
    group(page, 'Overdue').getByRole('listitem').filter({ hasText: yesterday }),
  ).toContainText('1 day overdue');

  // Logged just now, both also show under Recent activity, so look only at the follow-ups.
  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  await page.getByRole('checkbox', { name: `Mark done: ${yesterday}` }).check();
  await expect(followUps.getByText(yesterday)).toHaveCount(0);
  await page.reload();
  await expect(group(page, 'Due soon').getByText(today)).toBeVisible();
  await expect(followUps.getByText(yesterday)).toHaveCount(0);
});

test('winning a deal shows on the tiles and in recent activity, and makes the contact a customer', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const org = await api.organization(unique('Brockway Foods'));
  const contact = await api.contact(unique('Ines Duval'), {
    organization_id: org.id,
    status: 'qualified',
  });
  const deal = await api.deal(org.id, unique('Cold chain sensors'), {
    contact_id: contact.id,
    stage: 'negotiation',
    value: 41300,
  });

  await page.goto('/');
  const revenue = money(await tileValue(page, 'revenue'));
  const deals = Number(await tileValue(page, 'deals'));

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Won' }).click();
  await expect(page.getByText(`${contact.name} is now a customer.`)).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Dashboard' })
    .click();
  await expect.poll(async () => money(await tileValue(page, 'revenue'))).toBe(revenue + 41300);
  expect(Number(await tileValue(page, 'deals'))).toBe(deals + 1);
  const recent = page
    .getByRole('list', { name: 'Recent activity' })
    .getByRole('listitem')
    .filter({ hasText: 'Moved from Negotiation to Won' });
  await expect(recent.filter({ has: page.getByRole('link', { name: deal.name }) })).toBeVisible();

  await page.goto(`/contacts/${contact.id}`);
  await expect(
    page.getByRole('region', { name: 'Details' }).locator('.fact').filter({ hasText: 'Status' }),
  ).toContainText('Customer');
});

test("hovering over the line chart shows the month's figures", async ({ page }) => {
  await page.goto('/');
  const revenue = await tileValue(page, 'revenue');
  const chart = page.locator('[data-chart="revenue"] .recharts-surface');
  await expect(chart).toBeVisible();
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width - 14, box.y + box.height / 2);
  const month = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const tip = page.locator('[data-chart="revenue"] .chart-tip');
  await expect(tip).toBeVisible();
  await expect(tip).toContainText(`${month}, to date`);
  await expect(tip).toContainText(`Revenue won${revenue}`);
  await expect(tip).toContainText('Deals won');
});

test('hovering over the pipeline strip and the funnel shows their figures', async ({ page }) => {
  await page.goto('/');
  const strip = page.getByRole('region', { name: 'Open pipeline by stage' });
  const name = (await strip.locator('.pstrip-name').first().innerText()).trim();
  const value = (await strip.locator('.pstrip-value').first().innerText()).trim();
  const tip = page.locator('.mantine-Tooltip-tooltip');

  await strip.locator('.pstrip-seg').first().hover();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText(name);
  await expect(tip).toContainText('Open deals');
  await expect(tip).toContainText(`Value${value}`);
  await expect(tip).toContainText('Expected revenue');

  await page.mouse.move(0, 0);
  await expect(tip).toHaveCount(0);
  await page.locator('.hrows.funnel .hrow').first().hover();
  await expect(tip).toContainText('New');
  await expect(tip).toContainText('Share of New100%');
});
