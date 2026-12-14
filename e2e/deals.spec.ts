import { test, expect } from './fixtures';
import {
  Api,
  choose,
  column,
  dialog,
  isoDay,
  notification,
  pick,
  row,
  search,
  sortBy,
  timeline,
  todayText,
  unique,
} from './helpers';

const RANK = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];

test('the deal form needs an organization and sets the probability from the stage', async ({
  page,
  request,
}) => {
  const org = await new Api(request).organization(unique('Marlow Freight'));
  const name = unique('Yard cameras');
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  await dialog(page).getByRole('textbox', { name: 'Name' }).fill(name);
  await dialog(page).getByRole('textbox', { name: 'Value' }).fill('48000');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(dialog(page).getByText('Choose an organization')).toBeVisible();

  const probability = dialog(page).getByRole('textbox', { name: 'Probability of close' });
  await expect(probability).toHaveValue('5%');
  await pick(page, 'Stage', 'Proposal');
  await expect(probability).toHaveValue('40%');

  await choose(page, 'Organization', org.name);
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Deal added')).toBeVisible();
  await search(page, 'deals', name);
  await expect(row(page, name)).toContainText('Proposal');
  await expect(row(page, name)).toContainText('$48,000');
  await expect(row(page, name)).toContainText('$19,200');
});

test('a late deal shows the Late badge, and the table sorts by stage and by value', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const org = await api.organization(unique('Pellow Foods'));
  const late = await api.deal(org.id, unique('Cold room monitors'), {
    stage: 'qualified',
    close_date: isoDay(-3),
  });
  const onTime = await api.deal(org.id, unique('Cold room monitors'), {
    stage: 'qualified',
    close_date: isoDay(3),
  });

  await page.goto('/deals');
  await search(page, 'deals', org.name);
  await expect(row(page, late.name).getByText('Late', { exact: true })).toBeVisible();
  await expect(row(page, onTime.name).getByText('Late', { exact: true })).toHaveCount(0);

  await page.goto('/deals');
  await sortBy(page, 'Stage', 'ascending');
  const stages = (await column(page, 4)).map((text) => RANK.indexOf(text.trim()));
  expect(stages).not.toContain(-1);
  expect(stages).toEqual([...stages].sort((a, b) => a - b));

  const values = async () =>
    (await column(page, 5)).map((text) => Number(text.replace(/[$,]/g, '')));
  await sortBy(page, 'Value', 'ascending');
  const up = await values();
  expect(up).toEqual([...up].sort((a, b) => a - b));
  await sortBy(page, 'Value', 'descending');
  const down = await values();
  expect(down).toEqual([...down].sort((a, b) => b - a));
});

test('edit and delete a deal', async ({ page, request }) => {
  const api = new Api(request);
  const org = await api.organization(unique('Corran Print'));
  const deal = await api.deal(org.id, unique('Press upgrade'), { value: 20000 });
  for (const description of ['Sent the quote', 'Called about timing', 'Agreed a trial']) {
    await api.activity({ logged_on: 'deal', deal_id: deal.id, description });
  }

  await page.goto('/deals');
  await search(page, 'deals', deal.name);
  await page.getByRole('button', { name: `Edit ${deal.name}` }).click();
  await dialog(page).getByRole('textbox', { name: 'Value' }).fill('25000');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Deal saved')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, deal.name)).toContainText('$25,000');

  await page.getByRole('button', { name: `Delete ${deal.name}` }).click();
  await expect(dialog(page)).toContainText(
    `Delete ${deal.name}? The 3 activities logged on this deal will be deleted.`,
  );
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText(`No deals match “${deal.name}”`)).toBeVisible();
});

test("the stage control moves a deal, and winning sets today's close date and makes the contact a customer", async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const org = await api.organization(unique('Hollin Rail'));
  const contact = await api.contact(unique('Sana Iqbal'), {
    organization_id: org.id,
    status: 'lead',
  });
  const deal = await api.deal(org.id, unique('Depot scanners'), {
    contact_id: contact.id,
    stage: 'proposal',
  });

  await page.goto(`/deals/${deal.id}`);
  const control = page.getByRole('group', { name: 'Stage' });
  await expect(control.getByRole('button', { name: 'Proposal' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await control.getByRole('button', { name: 'Negotiation' }).click();
  await expect(control.getByRole('button', { name: 'Negotiation' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(notification(page, 'Moved to Negotiation')).toBeVisible();
  await expect(timeline(page).getByRole('listitem').first()).toContainText(
    'Moved from Proposal to Negotiation',
  );

  await control.getByRole('button', { name: 'Won' }).click();
  await expect(control.getByRole('button', { name: 'Won' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(notification(page, `${contact.name} is now a customer.`)).toBeVisible();
  const details = page.getByRole('region', { name: 'Details' });
  await expect(details.locator('.fact').filter({ hasText: 'Close date' })).toContainText(
    todayText(),
  );
  await expect(details.locator('.fact').filter({ hasText: 'Probability of close' })).toContainText(
    '100%',
  );

  await page.goto(`/contacts/${contact.id}`);
  await expect(
    page.getByRole('region', { name: 'Details' }).locator('.fact').filter({ hasText: 'Status' }),
  ).toContainText('Customer');
});
