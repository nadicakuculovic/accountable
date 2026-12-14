import { test, expect } from './fixtures';
import { Api, dayText, dialog, entry, isoDay, notification, timeline, unique } from './helpers';

async function setup(api: Api) {
  const org = await api.organization(unique('Wrenfield Clinics'));
  const contact = await api.contact(unique('Nadia Holm'), { organization_id: org.id });
  const deal = await api.deal(org.id, unique('Patient kiosks'), { contact_id: contact.id });
  return { org, contact, deal };
}

const logForm = (page: import('@playwright/test').Page) =>
  page.getByRole('form', { name: 'Log activity' });

test('a note with a follow-up, logged on a contact, shows first on their timeline', async ({
  page,
  request,
}) => {
  const api = new Api(request);
  const { contact } = await setup(api);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  await api.activity({
    logged_on: 'contact',
    contact_id: contact.id,
    description: 'Intro call booked',
    occurred_at: yesterday,
  });

  await page.goto(`/contacts/${contact.id}`);
  await expect(entry(page, 'Intro call booked')).toBeVisible();
  await page.getByRole('button', { name: 'Log activity' }).click();
  await logForm(page).getByRole('textbox', { name: 'Description' }).fill('Send the pricing sheet');
  const followUp = logForm(page).getByRole('textbox', { name: 'Follow-up date' });
  await followUp.fill(dayText(3));
  await followUp.press('Tab');
  await expect(followUp).toHaveValue(dayText(3));
  await logForm(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Activity logged')).toBeVisible();
  await expect(logForm(page)).toHaveCount(0);

  const first = timeline(page).getByRole('listitem').first();
  await expect(first).toContainText('Send the pricing sheet');
  await expect(first).toContainText('Follow-up');
  await expect(first.getByRole('checkbox', { name: 'Done' })).not.toBeChecked();
});

test("a call logged on a deal shows on the deal's and the main contact's timelines", async ({
  page,
  request,
}) => {
  const { contact, deal } = await setup(new Api(request));
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  await expect(logForm(page)).toContainText(`This will also show on ${contact.name}'s timeline`);
  await logForm(page)
    .locator('label')
    .filter({ hasText: /^Call$/ })
    .click();
  await logForm(page)
    .getByRole('textbox', { name: 'Description' })
    .fill('Walked through the install plan');
  await logForm(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Activity logged')).toBeVisible();
  const onDeal = entry(page, 'Walked through the install plan');
  await expect(onDeal.getByRole('link', { name: contact.name })).toBeVisible();
  await expect(onDeal.getByRole('button', { name: 'Call options' })).toBeVisible();

  await page.goto(`/contacts/${contact.id}`);
  await expect(
    entry(page, 'Walked through the install plan').getByRole('link', { name: deal.name }),
  ).toBeVisible();
});

test('an activity on a contact can be tied to their deal and shows on both', async ({
  page,
  request,
}) => {
  const { contact, deal } = await setup(new Api(request));
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  await logForm(page)
    .locator('label')
    .filter({ hasText: /^Email$/ })
    .click();
  await logForm(page).getByRole('textbox', { name: 'Description' }).fill('Sent the contract draft');
  await logForm(page).getByRole('combobox', { name: 'Deal' }).click();
  await page.getByRole('option', { name: deal.name, exact: true }).click();
  await logForm(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Activity logged')).toBeVisible();
  await expect(
    entry(page, 'Sent the contract draft').getByRole('link', { name: deal.name }),
  ).toBeVisible();

  await page.goto(`/deals/${deal.id}`);
  await expect(
    entry(page, 'Sent the contract draft').getByRole('link', { name: contact.name }),
  ).toBeVisible();
});

test('edit and delete an activity', async ({ page, request }) => {
  const api = new Api(request);
  const { contact } = await setup(api);
  await api.activity({
    logged_on: 'contact',
    contact_id: contact.id,
    description: 'Left a voicemail',
  });

  await page.goto(`/contacts/${contact.id}`);
  await entry(page, 'Left a voicemail').getByRole('button', { name: 'Note options' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(dialog(page)).toContainText('Edit note');
  await dialog(page)
    .getByRole('textbox', { name: 'Description' })
    .fill('Left a voicemail about the renewal');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(notification(page, 'Activity saved')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(entry(page, 'Left a voicemail about the renewal')).toBeVisible();

  await entry(page, 'Left a voicemail about the renewal')
    .getByRole('button', { name: 'Note options' })
    .click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(dialog(page)).toContainText('Delete this note?');
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(entry(page, 'Left a voicemail')).toHaveCount(0);
  await expect(page.getByText('No activity yet')).toBeVisible();
});

test('a stage change shows on both timelines, with no menu', async ({ page, request }) => {
  const { contact, deal } = await setup(new Api(request));
  await page.goto(`/deals/${deal.id}`);
  await page
    .getByRole('group', { name: 'Stage' })
    .getByRole('button', { name: 'Qualified' })
    .click();
  const onDeal = entry(page, 'Moved from New to Qualified');
  await expect(onDeal).toBeVisible();
  await expect(onDeal.getByRole('button')).toHaveCount(0);

  await page.goto(`/contacts/${contact.id}`);
  const onContact = entry(page, 'Moved from New to Qualified');
  await expect(onContact.getByRole('link', { name: deal.name })).toBeVisible();
  await expect(onContact.getByRole('button')).toHaveCount(0);
});

test('a follow-up can be marked done and then not done', async ({ page, request }) => {
  const api = new Api(request);
  const { contact } = await setup(api);
  await api.activity({
    logged_on: 'contact',
    contact_id: contact.id,
    description: 'Confirm the start date',
    follow_up_date: isoDay(-2),
  });

  await page.goto(`/contacts/${contact.id}`);
  const item = entry(page, 'Confirm the start date');
  await expect(item).toContainText('2 days overdue');
  await item.getByRole('checkbox', { name: 'Done' }).check();
  await expect(item).toContainText('Done');
  await expect(item).not.toContainText('overdue');

  await page.reload();
  await expect(item.getByRole('checkbox', { name: 'Done' })).toBeChecked();
  await item.getByRole('checkbox', { name: 'Done' }).uncheck();
  await expect(item).toContainText('2 days overdue');
  await page.reload();
  await expect(item.getByRole('checkbox', { name: 'Done' })).not.toBeChecked();
});
