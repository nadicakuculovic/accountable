import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { server } from '../../test/server';
import { renderWithProviders } from '../../test/render';
import { contact } from '../contacts/fixtures';
import type { Deal } from '../deals/api';
import { deal } from '../deals/fixtures';
import type { Organization } from './api';
import { organization } from './fixtures';
import { OrganizationPage } from './OrganizationPage';

const RECORD_LIST_SIZE = 100;
const LIST_PAGE = 'All organizations';
const NORTHWIND = organization({ notes: 'Prefers calls before 10 AM' });
const DEFAULT_CONTACT_COUNT = 3;

// The token check's answer when Supabase's keys are out of reach (users.md, "Backend").
const SIGN_IN_UNREACHABLE = "Can't reach the sign-in service. Try again.";
const SERVICE_UNAVAILABLE = 503;

// Midday in UTC, so the dates are the same in any time zone the tests run in.
const ADDED_AND_CHANGED = {
  created_at: '2026-12-11T12:00:00Z',
  updated_at: '2026-12-15T12:00:00Z',
  updated_by: { id: 'jordan', name: 'Jordan Lee' },
};

let deletes: string[] = [];

function person(id: number) {
  return contact({
    id,
    name: `Person ${id}`,
    email: `person${id}@northwind.test`,
    job_title: 'Buyer',
  });
}

/** An organization with this many contacts, and the given deals. */
function serve({
  record = NORTHWIND,
  contactTotal = DEFAULT_CONTACT_COUNT,
  deals = [],
}: {
  record?: Organization;
  contactTotal?: number;
  deals?: Deal[];
} = {}) {
  server.use(
    http.get('/api/organizations/7', () =>
      HttpResponse.json({ ...record, contact_count: contactTotal, deal_count: deals.length }),
    ),
    http.get('/api/contacts', ({ request }) => {
      const params = new URL(request.url).searchParams;
      const size = Number(params.get('page_size'));
      const count = params.get('organization_id') === '7' ? contactTotal : 0;
      const items = Array.from({ length: Math.min(size, count) }, (_, index) => person(index + 1));
      return HttpResponse.json({ items, total: count, page: 1, page_size: size });
    }),
    http.get('/api/deals', () =>
      HttpResponse.json({
        items: deals,
        total: deals.length,
        page: 1,
        page_size: RECORD_LIST_SIZE,
      }),
    ),
    http.delete('/api/organizations/7', ({ request }) => {
      deletes.push(new URL(request.url).pathname);
      return new HttpResponse(null, { status: 204 });
    }),
  );
}

beforeEach(() => {
  deletes = [];
});

function open(route = '/organizations/7') {
  return renderWithProviders(
    <Routes>
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/organizations" element={<p>{LIST_PAGE}</p>} />
    </Routes>,
    { route },
  );
}

const title = () => screen.findByRole('heading', { level: 1, name: 'Northwind Logistics' });
const section = (name: string) => within(screen.getByRole('region', { name }));

/** The value beside a label in the Details panel. */
function fact(label: string) {
  return section('Details').getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;
}

/** The last thing in the Details panel. */
function detailsEnd() {
  const details = screen.getByRole('region', { name: 'Details' });
  return within(details.lastElementChild as HTMLElement);
}

async function openDeleteDialog(user: ReturnType<typeof open>['user']) {
  await title();
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Delete organization' }));
  await dialog.findByText(/^Delete Northwind Logistics\?/);
  return dialog;
}

describe('OrganizationPage', () => {
  it('shows the industry, website link and notes', async () => {
    serve();
    open();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    await title();
    expect(screen.getByText('Logistics', { selector: '.page-sub' })).toBeInTheDocument();
    expect(fact('Industry')).toHaveTextContent('Logistics');
    const website = within(fact('Website')).getByRole('link', { name: 'northwind.test' });
    expect(website).toHaveAttribute('href', 'https://northwind.test');
    expect(website).toHaveAttribute('target', '_blank');
    expect(fact('Notes')).toHaveTextContent('Prefers calls before 10 AM');
  });

  it('marks the details it has no value for as not set', async () => {
    serve({ record: organization({ industry: null, website: null, notes: null }) });
    open();
    await title();
    expect(screen.getByText('Organization', { selector: '.page-sub' })).toBeInTheDocument();
    for (const label of ['Industry', 'Website', 'Notes']) {
      expect(fact(label)).toHaveTextContent('Not set');
    }
  });

  it('ends its details with who added it and who last changed it, with the dates', async () => {
    serve({ record: organization(ADDED_AND_CHANGED) });
    open();
    await title();
    expect(detailsEnd().getByText('Added by Alex Rivera, Dec 11, 2026')).toBeInTheDocument();
    expect(detailsEnd().getByText('Last changed by Jordan Lee, Dec 15, 2026')).toBeInTheDocument();
  });

  it('counts its contacts and deals in the section headings', async () => {
    serve({ contactTotal: 1, deals: [deal(), deal({ id: 32, name: 'Dock scheduling' })] });
    open();
    await title();
    expect(section('Contacts').getByText('1 contact')).toBeInTheDocument();
    expect(section('Deals').getByText('2 deals')).toBeInTheDocument();
  });

  it("lists its contacts with each one's job title, email and status", async () => {
    serve();
    open();
    const row = within(await screen.findByRole('row', { name: /Person 1/ }));
    expect(row.getByRole('link', { name: 'Person 1' })).toHaveAttribute('href', '/contacts/1');
    for (const text of ['Buyer', 'person1@northwind.test', 'Lead']) {
      expect(row.getByText(text)).toBeInTheDocument();
    }
  });

  it('says when it has no contacts or deals yet', async () => {
    serve({ contactTotal: 0 });
    open();
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument();
    expect(await screen.findByText('No deals yet')).toBeInTheDocument();
    expect(section('Contacts').getByText('0 contacts')).toBeInTheDocument();
  });

  it('says when its contacts list shows only some of them', async () => {
    serve({ contactTotal: 140 });
    open();
    expect(await screen.findByText('Person 100')).toBeInTheDocument();
    expect(screen.getByText('Showing 100 of 140')).toBeInTheDocument();
  });

  it('adds nothing when every contact is listed', async () => {
    serve({ contactTotal: 3 });
    open();
    expect(await screen.findByText('Person 3')).toBeInTheDocument();
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
  });

  it('lists its deals', async () => {
    serve({ deals: [deal()] });
    open();
    await title();
    expect(
      await section('Deals').findByRole('link', { name: 'Fleet telematics rollout' }),
    ).toHaveAttribute('href', '/deals/31');
  });

  it('fills in the organization on a new contact', async () => {
    serve();
    const { user } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add contact' }));
    expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveValue(
      'Northwind Logistics',
    );
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('fills in the organization on a new deal', async () => {
    serve();
    const { user } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add deal' }));
    expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveValue(
      'Northwind Logistics',
    );
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the organization in the edit form', async () => {
    serve();
    const { user } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit organization' }));
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Northwind Logistics');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deletes the organization after confirming, then goes back to the list', async () => {
    serve({ contactTotal: 4, deals: [deal(), deal({ id: 32 }), deal({ id: 33 })] });
    const { user, location } = open();
    const dialog = await openDeleteDialog(user);
    expect(
      dialog.getByText(
        'Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, without an organization.',
      ),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(LIST_PAGE)).toBeInTheDocument();
    expect(location().pathname).toBe('/organizations');
    expect(deletes).toEqual(['/api/organizations/7']);
  });

  it('stays on the organization when the delete fails', async () => {
    serve();
    server.use(
      http.delete('/api/organizations/7', () =>
        HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
      ),
    );
    const { user, location } = open();
    const dialog = await openDeleteDialog(user);
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Something went wrong on the server. Try again.',
    );
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(await title()).toBeInTheDocument();
    expect(location().pathname).toBe('/organizations/7');
  });

  it("says when the organization doesn't exist, with a link back to the list", async () => {
    server.use(
      http.get('/api/organizations/7', () =>
        HttpResponse.json({ detail: 'Organization not found' }, { status: 404 }),
      ),
    );
    open();
    expect(
      await screen.findByText("This organization doesn't exist. It may have been deleted."),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to organizations' })).toHaveAttribute(
      'href',
      '/organizations',
    );
  });

  it('treats an address without an organization number as a missing organization', () => {
    open('/organizations/northwind');
    expect(
      screen.getByText("This organization doesn't exist. It may have been deleted."),
    ).toBeInTheDocument();
  });

  it("offers Retry when the server can't be reached", async () => {
    serve();
    server.use(http.get('/api/organizations/7', () => HttpResponse.error(), { once: true }));
    const { user } = open();
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await title()).toBeInTheDocument();
  });

  it("says when the sign-in service can't be reached, and offers Retry", async () => {
    server.use(
      http.get('/api/organizations/7', () =>
        HttpResponse.json({ detail: SIGN_IN_UNREACHABLE }, { status: SERVICE_UNAVAILABLE }),
      ),
    );
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent(SIGN_IN_UNREACHABLE);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
