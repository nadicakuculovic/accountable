import { test, expect } from './fixtures';
import {
  Api,
  choose,
  column,
  dialog,
  notification,
  row,
  rows,
  search,
  sortBy,
  unique,
} from './helpers';

test('add, find, edit and keep an organization', async ({ page }) => {
  const name = unique('Quillon Works');
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(dialog(page).getByText('Enter a name')).toBeVisible();

  await dialog(page).getByRole('textbox', { name: 'Name' }).fill(name);
  await dialog(page).getByRole('combobox', { name: 'Industry' }).fill('Robotics');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Organization added')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);

  await search(page, 'organizations', name);
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, name)).toContainText('Robotics');

  await page.getByRole('button', { name: `Edit ${name}` }).click();
  await dialog(page).getByRole('textbox', { name: 'Website' }).fill('www.quillon.test');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Organization saved')).toBeVisible();
  await expect(row(page, name)).toContainText('www.quillon.test');

  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Search organizations' })).toHaveValue(name);
  await expect(row(page, name)).toContainText('www.quillon.test');
});

test('sort by name both ways and page forward', async ({ page, request }) => {
  const api = new Api(request);
  const { total } = await api.get<{ total: number }>('/api/organizations?page_size=25');
  for (let i = total; i < 26; i += 1) await api.organization(unique('Paging Co'));

  await page.goto('/organizations');
  const lower = (names: string[]) => names.map((n) => n.toLowerCase());

  await sortBy(page, 'Name', 'ascending');
  const up = lower(await column(page, 1));
  expect(up).toHaveLength(25);
  expect(up).toEqual([...up].sort());

  await sortBy(page, 'Name', 'descending');
  await expect(page).toHaveURL(/order=desc/);
  const down = lower(await column(page, 1));
  expect(down).toEqual([...down].sort().reverse());

  await sortBy(page, 'Name', 'ascending');
  await expect(page.locator('.table-range')).toHaveText(/^1–25 of \d+$/);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('.table-range')).toHaveText(/^26–\d+ of \d+$/);
  const second = lower(await column(page, 1));
  expect(second[0] >= up[24]).toBe(true);
});

test("an organization's page shows its records, and deleting it keeps them", async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const org = await api.organization(unique('Brindle Mills'), { industry: 'Manufacturing' });
  const ana = await api.contact(unique('Ana Ruiz'), { organization_id: org.id });
  const ben = await api.contact(unique('Ben Ode'), { organization_id: org.id });
  const deal = await api.deal(org.id, unique('Loom sensors'), { contact_id: ana.id });

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole('heading', { name: org.name })).toBeVisible();
  const contacts = page.getByRole('region', { name: 'Contacts' });
  await expect(contacts.getByRole('link', { name: ana.name })).toBeVisible();
  await expect(contacts.getByRole('link', { name: ben.name })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: deal.name }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog(page)).toContainText(
    `Delete ${org.name}? Its 2 contacts and 1 deal will stay, without an organization.`,
  );
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/organizations$/);

  await page.goto('/contacts');
  await search(page, 'contacts', ana.name);
  await expect(rows(page)).toHaveCount(1);
  expect((await column(page, 2))[0].trim()).toBe('');

  await page.goto('/deals');
  await search(page, 'deals', deal.name);
  await expect(rows(page)).toHaveCount(1);
  expect((await column(page, 2))[0].trim()).toBe('');
  await expect(row(page, deal.name).getByRole('link', { name: ana.name })).toBeVisible();
});

test('the contact form can pick an organization by searching', async ({ page, request }) => {
  const api = new Api(request);
  const org = await api.organization(unique('Saltmarsh Labs'));
  const name = unique('Ivo Petrov');
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  await dialog(page).getByRole('textbox', { name: 'Name' }).fill(name);
  await choose(page, 'Organization', org.name);
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Contact added')).toBeVisible();
  await page.goto(`/organizations/${org.id}`);
  await expect(
    page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name }),
  ).toBeVisible();
});
