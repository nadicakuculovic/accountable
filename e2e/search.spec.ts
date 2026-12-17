import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Api, rows, unique } from './helpers';

/** A word no other record has, such as "Qzlr4k1", so the matches are only this test's. */
const tag = () => unique('Qz').replace(' ', '');

const box = (page: Page) => page.getByRole('combobox', { name: 'Search' });
const listbox = (page: Page) => page.getByRole('listbox');
const group = (page: Page, name: string) => listbox(page).getByRole('group', { name });

async function searchFor(page: Page, text: string) {
  await box(page).fill(text);
  await expect(listbox(page)).toBeVisible();
}

test('part of a name, in another case, finds a new organization, contact and deal, and opens each', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const word = tag();
  const org = await api.organization(`${word} Freight`, { industry: 'Logistics' });
  const contact = await api.contact(`Mira ${word}son`, { organization_id: org.id });
  const deal = await api.deal(org.id, `${word} cold chain`);
  // Part of the word, in capitals.
  const part = word.slice(1).toUpperCase();

  await page.goto('/pipeline');
  await searchFor(page, part);
  await expect(group(page, 'Organizations').getByRole('option')).toHaveText([
    `${word} FreightLogistics`,
  ]);
  await expect(group(page, 'Contacts').getByRole('option')).toHaveText([
    `Mira ${word}son${word} Freight`,
  ]);
  await expect(group(page, 'Deals').getByRole('option')).toHaveText([
    `${word} cold chain${word} Freight · New`,
  ]);

  // By click.
  await group(page, 'Organizations').getByRole('option').click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible();
  await expect(box(page)).toHaveValue('');
  await expect(listbox(page)).toHaveCount(0);

  // By the arrow keys and Enter, across the groups.
  await searchFor(page, part);
  await box(page).press('ArrowDown');
  await box(page).press('ArrowDown');
  await box(page).press('Enter');
  await expect(page).toHaveURL(`/contacts/${contact.id}`);
  await expect(page.getByRole('heading', { level: 1, name: contact.name })).toBeVisible();

  await searchFor(page, part.toLowerCase());
  for (let i = 0; i < 3; i += 1) await box(page).press('ArrowDown');
  await box(page).press('Enter');
  await expect(page).toHaveURL(`/deals/${deal.id}`);
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible();
});

test('"See all" opens the table with the search filled in', async ({ page, request }) => {
  const api = new Api(request);
  const word = tag();
  for (let i = 1; i <= 6; i += 1) await api.contact(`${word} contact ${i}`);

  await page.goto('/');
  await searchFor(page, word);
  const contacts = group(page, 'Contacts').getByRole('option');
  await expect(contacts).toHaveCount(6);
  await contacts.last().click();

  await expect(page).toHaveURL(`/contacts?q=${word}`);
  await expect(page.getByRole('textbox', { name: 'Search contacts' })).toHaveValue(word);
  await expect(rows(page)).toHaveCount(6);
  await expect(box(page)).toHaveValue('');
});

test('full groups stay inside the window, and the arrow keys reach the last line', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const word = tag();
  // Each with a detail line under its name, as real records have.
  for (let i = 1; i <= 6; i += 1) {
    const org = await api.organization(`${word} org ${i}`, { industry: 'Logistics' });
    await api.contact(`${word} contact ${i}`, { organization_id: org.id });
    await api.deal(org.id, `${word} deal ${i}`);
  }

  await page.goto('/');
  await searchFor(page, word);
  // Five matches and a "See all" line in each of the three groups.
  await expect(listbox(page).getByRole('option')).toHaveCount(18);
  const window = page.viewportSize()!;
  const dropdown = (await page.locator('.search-dropdown').boundingBox())!;
  expect(
    dropdown.y + dropdown.height,
    `dropdown from ${dropdown.y} to ${dropdown.y + dropdown.height}, window ${window.height}`,
  ).toBeLessThanOrEqual(window.height);

  const seeAllDeals = group(page, 'Deals').getByRole('option').last();
  for (let i = 0; i < 18; i += 1) await box(page).press('ArrowDown');
  await expect(seeAllDeals).toHaveAttribute('data-combobox-selected');
  await expect(seeAllDeals).toBeInViewport();
  await box(page).press('Enter');
  await expect(page).toHaveURL(`/deals?q=${word}`);
});

test('text that matches nothing says so, and Esc closes it keeping the text', async ({ page }) => {
  const text = `${tag()}-nothing`;
  await page.goto('/deals');
  await searchFor(page, text);
  await expect(listbox(page)).toContainText(`No matches for "${text}"`);

  await box(page).press('Escape');
  await expect(listbox(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue(text);
});
