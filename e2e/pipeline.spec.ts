import type { Locator, Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { Api, choose, dialog, isoDay, notification, row, search, unique } from './helpers';

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const card = (page: Page, id: number) => page.locator(`[data-deal-id="${id}"]`);
const idsIn = (page: Page, name: string) =>
  column(page, name)
    .locator('[data-deal-id]')
    .evaluateAll((cards) =>
      cards.map((element) => Number((element as HTMLElement).dataset.dealId)),
    );
const money = (text: string) => Number(text.replace(/[$,]/g, ''));
const figure = async (page: Page, name: 'count' | 'value' | 'expected') =>
  money(await page.locator(`[data-figure="${name}"]`).innerText());
const columnValue = async (page: Page, name: string) =>
  money(await column(page, name).locator('.col-sum-top .num').innerText());

/** Drags with the mouse in small steps, which dnd-kit's pointer sensor needs (R2). */
async function drag(page: Page, source: Locator, target: Locator, where: 'top' | 'bottom' = 'top') {
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  const startX = from.x + from.width / 2;
  const startY = from.y + from.height / 2;
  const endX = to.x + to.width / 2;
  const endY = where === 'top' ? to.y + 12 : to.y + to.height - 12;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 25 });
  await page.mouse.move(endX, endY + 2, { steps: 3 });
  await page.mouse.up();
}

function waitForMove(page: Page, dealId: number) {
  return page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/deals/${dealId}/move`) &&
      response.request().method() === 'POST',
  );
}

async function setup(page: Page, api: Api) {
  const org = await api.organization(unique('Halden Outdoor'));
  return { org };
}

test('dragging a card to another column changes its stage and probability, and the totals at once', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const { org } = await setup(page, api);
  const deal = await api.deal(org.id, unique('Trail cameras'), {
    stage: 'qualified',
    value: 40000,
  });

  // Hold the server's answer back, to show the board doesn't wait for it.
  await page.route('**/api/deals/*/move', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/pipeline');
  await expect(card(page, deal.id)).toBeVisible();
  const firstInProposal = (await idsIn(page, 'Proposal'))[0];
  const before = {
    count: await figure(page, 'count'),
    value: await figure(page, 'value'),
    expected: await figure(page, 'expected'),
  };
  const proposalBefore = await columnValue(page, 'Proposal');
  const qualifiedBefore = await columnValue(page, 'Qualified');

  const moved = waitForMove(page, deal.id);
  await drag(page, card(page, deal.id), card(page, firstInProposal), 'top');

  const fast = { timeout: 1000 };
  await expect(column(page, 'Proposal').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible(fast);
  await expect.poll(() => columnValue(page, 'Proposal'), fast).toBe(proposalBefore + 40000);
  await expect.poll(() => columnValue(page, 'Qualified'), fast).toBe(qualifiedBefore - 40000);
  // From 20% to 40% of $40,000 adds $8,000 of expected revenue.
  await expect.poll(() => figure(page, 'expected'), fast).toBe(before.expected + 8000);
  expect(await figure(page, 'count')).toBe(before.count);
  expect(await figure(page, 'value')).toBe(before.value);

  const response = await moved;
  expect(response.request().postDataJSON()).toEqual({
    stage: 'proposal',
    before_deal_id: firstInProposal,
  });
  expect(response.ok()).toBe(true);

  await page.goto('/deals');
  await search(page, 'deals', deal.name);
  await expect(row(page, deal.name)).toContainText('Proposal');
  await expect(row(page, deal.name)).toContainText('40%');
});

test('dragging within a column, including to the bottom, keeps the order after a refresh', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const { org } = await setup(page, api);
  // Lost shows only deals closed in the last 30 days, so the column is short enough to reach its bottom.
  const first = await api.deal(org.id, unique('Tent rental'), { stage: 'lost' });
  const second = await api.deal(org.id, unique('Kayak fleet'), { stage: 'lost' });
  await page.goto('/pipeline');
  const start = await idsIn(page, 'Lost');
  expect(start.slice(0, 2)).toEqual([second.id, first.id]);

  // To the bottom: drop in the empty space under the last card.
  let moved = waitForMove(page, second.id);
  await drag(page, card(page, second.id), column(page, 'Lost').locator('.cards'), 'bottom');
  let response = await moved;
  expect(response.request().postDataJSON()).toEqual({ stage: 'lost', before_deal_id: null });
  const atBottom = [...start.filter((id) => id !== second.id), second.id];
  await expect.poll(() => idsIn(page, 'Lost')).toEqual(atBottom);

  // Into the middle: just under the next card.
  const next = atBottom[1];
  moved = waitForMove(page, first.id);
  await drag(page, card(page, first.id), card(page, next), 'bottom');
  response = await moved;
  const reordered = [next, first.id, ...atBottom.slice(2)];
  expect(response.request().postDataJSON()).toEqual({
    stage: 'lost',
    before_deal_id: reordered[2],
  });
  await expect.poll(() => idsIn(page, 'Lost')).toEqual(reordered);

  await page.reload();
  await expect.poll(() => idsIn(page, 'Lost')).toEqual(reordered);
});

test('the keyboard moves a card: Space, arrows, Space', async ({ page, request }) => {
  const api = new Api(request);
  const { org } = await setup(page, api);
  const deal = await api.deal(org.id, unique('Ski rack'), { stage: 'qualified', value: 12000 });
  await page.goto('/pipeline');
  await card(page, deal.id).focus();
  const moved = waitForMove(page, deal.id);
  // Wait after each key, as a person would: the arrow keys work once the card is picked up.
  await page.keyboard.press('Space');
  await expect(card(page, deal.id)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(column(page, 'Proposal').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  await page.keyboard.press('Space');
  await expect(
    page.getByRole('status').filter({ hasText: 'was dropped in Proposal' }),
  ).toBeAttached();
  const response = await moved;
  expect(response.request().postDataJSON()).toMatchObject({ stage: 'proposal' });
  await expect(column(page, 'Proposal').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();

  await page.reload();
  await expect(column(page, 'Proposal').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
});

test('Enter opens a card, and drops it while it is held', async ({ page, request }) => {
  const api = new Api(request);
  const { org } = await setup(page, api);
  const deal = await api.deal(org.id, unique('Tow bar'), { stage: 'qualified' });
  await page.goto('/pipeline');

  await card(page, deal.id).focus();
  await page.keyboard.press('Space');
  await expect(card(page, deal.id)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('status').filter({ hasText: 'was dropped in Qualified' }),
  ).toBeAttached();
  await expect(card(page, deal.id)).not.toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/pipeline$/);

  await card(page, deal.id).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await expect(page.getByRole('heading', { name: deal.name })).toBeVisible();
});

test('holding a card in the gap between two columns causes no errors', async ({
  page,
  request,
}) => {
  // Here the card overlaps both columns. Comparing the overlap used to move it back and
  // forth without end, until React stopped with "Maximum update depth exceeded".
  const api = new Api(request);
  const { org } = await setup(page, api);
  const deal = await api.deal(org.id, unique('Snowshoe hire'), { stage: 'qualified' });
  await page.goto('/pipeline');
  const box = (await card(page, deal.id).boundingBox())!;
  const qualified = (await column(page, 'Qualified').boundingBox())!;
  const gapX = qualified.x + qualified.width + 6;
  for (const dy of [-40, -20, 0, 20]) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 8, box.y + box.height / 2 + 8, { steps: 4 });
    await page.mouse.move(gapX, box.y + box.height / 2 + dy, { steps: 15 });
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(column(page, 'Qualified').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  }
});

test('"Add deal" in a column adds the deal at that stage, at the top', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const { org } = await setup(page, api);
  const name = unique('Bike lockers');
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add deal to Negotiation' }).click();
  await expect(dialog(page).getByRole('combobox', { name: 'Stage' })).toHaveValue('Negotiation');
  await expect(dialog(page).getByRole('textbox', { name: 'Probability of close' })).toHaveValue(
    '70%',
  );
  await dialog(page).getByRole('textbox', { name: 'Name' }).fill(name);
  await choose(page, 'Organization', org.name);
  await dialog(page).getByRole('textbox', { name: 'Value' }).fill('23000');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Deal added')).toBeVisible();
  await expect(column(page, 'Negotiation').locator('[data-deal-id]').first()).toContainText(name);
});

test('late cards show the badge, and Won and Lost show only the last 30 days', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const { org } = await setup(page, api);
  const late = await api.deal(org.id, unique('Ranger radios'), {
    stage: 'qualified',
    close_date: isoDay(-2),
  });
  const onTime = await api.deal(org.id, unique('Ranger radios'), {
    stage: 'qualified',
    close_date: isoDay(5),
  });
  const recent = await api.deal(org.id, unique('Cabin booking'), {
    stage: 'won',
    close_date: isoDay(-10),
  });
  const older = await api.deal(org.id, unique('Cabin booking'), {
    stage: 'won',
    close_date: isoDay(-45),
  });

  await page.goto('/pipeline');
  await expect(card(page, late.id).getByText('Late', { exact: true })).toBeVisible();
  await expect(card(page, onTime.id).getByText('Late', { exact: true })).toHaveCount(0);
  await expect(column(page, 'Won').locator(`[data-deal-id="${recent.id}"]`)).toBeVisible();
  await expect(card(page, older.id)).toHaveCount(0);
  await expect(column(page, 'Won')).toContainText('Closed in the last 30 days');

  await page.goto('/deals');
  await search(page, 'deals', older.name);
  await expect(row(page, older.name)).toContainText('Won');
});

test.describe('a failed move', () => {
  test.use({ allowedProblems: /api 500: POST .*\/move|Failed to load resource: .* 500/ });

  test('puts the card back and says so', async ({ page, request }) => {
    const api = new Api(request);
    const { org } = await setup(page, api);
    const deal = await api.deal(org.id, unique('Canoe storage'), {
      stage: 'qualified',
      value: 30000,
    });
    await page.route('**/api/deals/*/move', (route) =>
      route.fulfill({ status: 500, body: 'Internal Server Error' }),
    );
    await page.goto('/pipeline');
    const proposalBefore = await columnValue(page, 'Proposal');
    const expectedBefore = await figure(page, 'expected');

    const moved = waitForMove(page, deal.id);
    await drag(
      page,
      card(page, deal.id),
      column(page, 'Proposal').locator('[data-deal-id]').first(),
      'top',
    );
    await moved;
    await expect(notification(page, 'Couldn’t move the deal. Try again.')).toBeVisible();
    await expect(column(page, 'Qualified').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
    await expect(column(page, 'Proposal').locator(`[data-deal-id="${deal.id}"]`)).toHaveCount(0);
    await expect.poll(() => columnValue(page, 'Proposal')).toBe(proposalBefore);
    await expect.poll(() => figure(page, 'expected')).toBe(expectedBefore);
  });
});
