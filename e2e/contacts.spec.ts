import { test, expect } from './fixtures';
import { Api, column, dialog, notification, row, rows, search, unique } from './helpers';

test('add contacts, then filter by status together with a search', async ({ page }) => {
  const tag = unique('Kestrel');
  const people = [
    { name: `Lena ${tag}`, status: 'Lead' },
    { name: `Omar ${tag}`, status: 'Qualified' },
    { name: `Rhea ${tag}`, status: 'Customer' },
  ];
  await page.goto('/contacts');
  for (const person of people) {
    await page.getByRole('button', { name: 'Add contact' }).click();
    await dialog(page).getByRole('textbox', { name: 'Name' }).fill(person.name);
    if (person.status !== 'Lead')
      await dialog(page)
        .locator('label')
        .filter({ hasText: new RegExp(`^${person.status}$`) })
        .click();
    await dialog(page).getByRole('button', { name: 'Save' }).click();
    await expect(notification(page, 'Contact added').first()).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
  }

  await search(page, 'contacts', tag);
  await expect(rows(page)).toHaveCount(3);
  for (const person of people) await expect(row(page, person.name)).toContainText(person.status);

  const filter = page.locator('.mantine-SegmentedControl-root').filter({ hasText: 'All' });
  await filter
    .locator('label')
    .filter({ hasText: /^Qualified$/ })
    .click();
  await expect(page).toHaveURL(/status=qualified/);
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, people[1].name)).toBeVisible();

  await page.reload();
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, people[1].name)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search contacts' })).toHaveValue(tag);

  await row(page, people[1].name).getByRole('link', { name: people[1].name }).click();
  await expect(page.getByRole('heading', { name: people[1].name })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/status=qualified/);
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, people[1].name)).toBeVisible();

  await page.getByRole('button', { name: `Edit ${people[1].name}` }).click();
  await dialog(page).getByRole('textbox', { name: 'Job title' }).fill('Head of Operations');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Contact saved')).toBeVisible();
  await expect(row(page, people[1].name)).toContainText('Head of Operations');

  await filter
    .locator('label')
    .filter({ hasText: /^Customer$/ })
    .click();
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, people[2].name)).toBeVisible();
});

test("a contact's page shows their organization and deals, and deleting keeps the deals", async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const org = await api.organization(unique('Ferrow Dental'));
  const contact = await api.contact(unique('Tomas Berg'), {
    organization_id: org.id,
    job_title: 'Practice Manager',
  });
  const deal = await api.deal(org.id, unique('Chairside tablets'), { contact_id: contact.id });
  await api.activity({ logged_on: 'contact', contact_id: contact.id, deal_id: deal.id });
  await api.activity({
    logged_on: 'contact',
    contact_id: contact.id,
    type: 'call',
    description: 'Asked about delivery',
  });
  expect((await api.timeline({ deal_id: deal.id })).total).toBe(1);

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole('heading', { name: contact.name })).toBeVisible();
  await expect(page.getByRole('link', { name: org.name }).first()).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: deal.name }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog(page)).toContainText(
    `Delete ${contact.name}? This contact's 1 deal will stay, without a main contact. The 2 activities logged on this contact will be deleted.`,
  );
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/contacts$/);

  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole('heading', { name: deal.name })).toBeVisible();
  const details = page.getByRole('region', { name: 'Details' });
  await expect(details.locator('.fact').filter({ hasText: 'Main contact' })).toContainText(
    'Not set',
  );
  expect((await api.timeline({ deal_id: deal.id })).total).toBe(0);

  await page.goto('/contacts');
  await search(page, 'contacts', contact.name);
  await expect(page.getByText(`No contacts match “${contact.name}”`)).toBeVisible();
  expect(await column(page, 1)).toEqual([]);
});
