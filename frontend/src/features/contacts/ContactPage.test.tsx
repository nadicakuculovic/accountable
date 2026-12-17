import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { deal } from '../deals/fixtures';
import type { ContactDetail } from './api';
import { ContactPage } from './ContactPage';
import { contact } from './fixtures';

const MAYA = contact({ deal_count: 2, logged_activity_count: 9 });
const LIST_PAGE = 'All contacts';
const RECORD_LIST_SIZE = 100;
const TIMELINE_PAGE_SIZE = 50;

// The token check's answer when Supabase's keys are out of reach (users.md, "Backend").
const SIGN_IN_UNREACHABLE = "Can't reach the sign-in service. Try again.";
const SERVICE_UNAVAILABLE = 503;

// Midday in UTC, so the dates are the same in any time zone the tests run in.
const ADDED_AND_CHANGED = {
  created_at: '2026-12-11T12:00:00Z',
  updated_at: '2026-12-15T12:00:00Z',
  updated_by: { id: 'jordan', name: 'Jordan Lee' },
};

let dealRequests: URLSearchParams[] = [];
let deletes: string[] = [];

function serve(record: ContactDetail = MAYA) {
  server.use(
    http.get('/api/contacts/5', () => HttpResponse.json(record)),
    http.get('/api/deals', ({ request }) => {
      dealRequests.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        items: [deal()],
        total: 1,
        page: 1,
        page_size: RECORD_LIST_SIZE,
      });
    }),
    http.get('/api/activities', () =>
      HttpResponse.json({ items: [], total: 0, page: 1, page_size: TIMELINE_PAGE_SIZE }),
    ),
    http.delete('/api/contacts/5', ({ request }) => {
      deletes.push(new URL(request.url).pathname);
      return new HttpResponse(null, { status: 204 });
    }),
  );
}

beforeEach(() => {
  dealRequests = [];
  deletes = [];
});

function open(route = '/contacts/5') {
  return renderWithProviders(
    <Routes>
      <Route path="/contacts/:id" element={<ContactPage />} />
      <Route path="/contacts" element={<p>{LIST_PAGE}</p>} />
    </Routes>,
    { route },
  );
}

const title = () => screen.findByRole('heading', { level: 1, name: /Maya Chen/ });

/** The value beside a label in the Details panel. */
function fact(label: string) {
  const details = within(screen.getByRole('region', { name: 'Details' }));
  return details.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;
}

/** The last thing in the Details panel. */
function detailsEnd() {
  const details = screen.getByRole('region', { name: 'Details' });
  return within(details.lastElementChild as HTMLElement);
}

describe('ContactPage', () => {
  it('shows the status, organization link, email link, phone and job title', async () => {
    serve();
    open();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(await title()).toHaveTextContent('Lead');
    expect(fact('Status')).toHaveTextContent('Lead');
    expect(within(fact('Organization')).getByRole('link')).toHaveAttribute(
      'href',
      '/organizations/7',
    );
    expect(
      within(fact('Email')).getByRole('link', { name: 'maya@northwind.test' }),
    ).toHaveAttribute('href', 'mailto:maya@northwind.test');
    expect(fact('Phone')).toHaveTextContent('555-0142');
    expect(fact('Job title')).toHaveTextContent('Operations lead');
  });

  it('marks the details a contact has no value for as not set', async () => {
    serve(
      contact({
        email: null,
        phone: null,
        job_title: null,
        organization_id: null,
        organization_name: null,
      }),
    );
    open();
    await title();
    for (const label of ['Organization', 'Job title', 'Email', 'Phone']) {
      expect(fact(label)).toHaveTextContent('Not set');
    }
    expect(screen.queryByRole('link', { name: 'Northwind Logistics' })).not.toBeInTheDocument();
  });

  it('ends its details with who added it and who last changed it, with the dates', async () => {
    serve(contact(ADDED_AND_CHANGED));
    open();
    await title();
    expect(detailsEnd().getByText('Added by Alex Rivera, Dec 11, 2026')).toBeInTheDocument();
    expect(detailsEnd().getByText('Last changed by Jordan Lee, Dec 15, 2026')).toBeInTheDocument();
  });

  it('lists the deals where they are the main contact', async () => {
    serve();
    open();
    const deals = within(await screen.findByRole('region', { name: 'Deals' }));
    expect(await deals.findByRole('link', { name: 'Fleet telematics rollout' })).toHaveAttribute(
      'href',
      '/deals/31',
    );
    expect(dealRequests[0].get('contact_id')).toBe('5');
  });

  it('fills in the contact and their organization on a new deal', async () => {
    serve();
    const { user } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add deal' }));
    expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveValue(
      'Northwind Logistics',
    );
    expect(dialog.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Maya Chen');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the contact in the edit form', async () => {
    serve();
    const { user } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit contact' }));
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Maya Chen');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deletes the contact after confirming, then goes back to the list', async () => {
    serve();
    const { user, location } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete contact' }));
    expect(
      await dialog.findByText(
        "Delete Maya Chen? This contact's 2 deals will stay, without a main contact. The 9 activities logged on this contact will be deleted.",
      ),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(LIST_PAGE)).toBeInTheDocument();
    expect(location().pathname).toBe('/contacts');
    expect(deletes).toEqual(['/api/contacts/5']);
  });

  it('stays on the contact when the delete fails', async () => {
    serve();
    server.use(
      http.delete('/api/contacts/5', () =>
        HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
      ),
    );
    const { user, location } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete contact' }));
    await dialog.findByText(/^Delete Maya Chen\?/);
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Something went wrong on the server. Try again.',
    );
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(await title()).toBeInTheDocument();
    expect(location().pathname).toBe('/contacts/5');
  });

  it("says when the contact doesn't exist, with a link back to the list", async () => {
    server.use(
      http.get('/api/contacts/5', () =>
        HttpResponse.json({ detail: 'Contact not found' }, { status: 404 }),
      ),
    );
    open();
    expect(
      await screen.findByText("This contact doesn't exist. It may have been deleted."),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to contacts' })).toHaveAttribute(
      'href',
      '/contacts',
    );
  });

  it('treats an address without a contact number as a missing contact', () => {
    open('/contacts/maya');
    expect(
      screen.getByText("This contact doesn't exist. It may have been deleted."),
    ).toBeInTheDocument();
  });

  it("offers Retry when the server can't be reached", async () => {
    serve();
    server.use(http.get('/api/contacts/5', () => HttpResponse.error(), { once: true }));
    const { user } = open();
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await title()).toBeInTheDocument();
  });

  it("says when the sign-in service can't be reached, and offers Retry", async () => {
    server.use(
      http.get('/api/contacts/5', () =>
        HttpResponse.json({ detail: SIGN_IN_UNREACHABLE }, { status: SERVICE_UNAVAILABLE }),
      ),
    );
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent(SIGN_IN_UNREACHABLE);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
