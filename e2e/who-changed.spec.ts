import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { Api, entry, todayText, unique } from './helpers';

const ALEX = 'Alex Rivera';
const JORDAN = 'Jordan Lee';
// Secondary ink, Slate #4F6E78, in light mode.
const SECONDARY_INK = 'rgb(79, 110, 120)';

/** A record page's two lines at the end of its details. */
async function expectAddedAndChanged(page: Page, path: string, addedBy: string, changedBy: string) {
  await page.goto(path);
  const details = page.getByRole('region', { name: 'Details' });
  const added = details.getByText(`Added by ${addedBy}, ${todayText()}`);
  await expect(added).toBeVisible();
  await expect(added).toHaveCSS('color', SECONDARY_INK);
  await expect(details.getByText(`Last changed by ${changedBy}, ${todayText()}`)).toBeVisible();
}

test('each record shows who added it and who last changed it', async ({ page, request }) => {
  const alex = new Api(request);
  const jordan = await alex.as(JORDAN);
  const org = await alex.organization(unique('Halden Freight'));
  const contact = await alex.contact(unique('Ines Carvalho'), { organization_id: org.id });
  const deal = await alex.deal(org.id, unique('Cold chain sensors'), { contact_id: contact.id });
  const note = await alex.activity({
    logged_on: 'deal',
    deal_id: deal.id,
    description: 'Sent the sensor spec',
  });

  await jordan.patch(`/api/organizations/${org.id}`, { industry: 'Freight' });
  await jordan.patch(`/api/contacts/${contact.id}`, { job_title: 'Fleet manager' });
  await jordan.patch(`/api/deals/${deal.id}`, { value: 24000 });
  await jordan.patch(`/api/activities/${note.id}`, {
    description: 'Sent the sensor spec and prices',
  });

  await expectAddedAndChanged(page, `/organizations/${org.id}`, ALEX, JORDAN);
  await expectAddedAndChanged(page, `/contacts/${contact.id}`, ALEX, JORDAN);
  await expectAddedAndChanged(page, `/deals/${deal.id}`, ALEX, JORDAN);

  const line = entry(page, 'Sent the sensor spec and prices').getByText(
    `Added by ${ALEX} · Last changed by ${JORDAN}`,
  );
  await expect(line).toBeVisible();
  await expect(line).toHaveCSS('color', SECONDARY_INK);
});

test('a stage change is credited to whoever moved the deal', async ({ page, request }) => {
  const alex = new Api(request);
  const jordan = await alex.as(JORDAN);
  const org = await alex.organization(unique('Ostrava Cables'));
  const deal = await alex.deal(org.id, unique('Harbour cranes'));

  // The browser is signed in as Alex, so Jordan's drag goes through the move the board sends.
  await jordan.post(`/api/deals/${deal.id}/move`, { stage: 'qualified', before_deal_id: null });

  await expectAddedAndChanged(page, `/deals/${deal.id}`, ALEX, JORDAN);
  await expect(entry(page, 'Moved from New to Qualified')).toContainText(
    `Added by ${JORDAN} · Last changed by ${JORDAN}`,
  );
});
