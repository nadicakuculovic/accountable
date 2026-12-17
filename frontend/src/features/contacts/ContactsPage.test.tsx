import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { ContactsPage } from './ContactsPage';
import { contact } from './fixtures';

const PAGE_SIZE = 25;
const MAYA = contact();
const OMAR = contact({
  id: 6,
  name: 'Omar Haddad',
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: 'customer',
});
const MAYA_LINKED_DEALS = 2;
const MAYA_LOGGED_ACTIVITIES = 9;

type Sent = { method: string; path: string; body?: unknown };

let listRequests: URLSearchParams[] = [];
let sent: Sent[] = [];

function lastListRequest() {
  return listRequests[listRequests.length - 1];
}

beforeEach(() => {
  listRequests = [];
  sent = [];
  server.use(
    http.get('/api/contacts', ({ request }) => {
      const params = new URL(request.url).searchParams;
      listRequests.push(params);
      const status = params.get('status');
      const items = [MAYA, OMAR].filter((row) => !status || row.status === status);
      return HttpResponse.json({ items, total: items.length, page: 1, page_size: PAGE_SIZE });
    }),
    http.get('/api/contacts/5', () =>
      HttpResponse.json({
        ...MAYA,
        deal_count: MAYA_LINKED_DEALS,
        logged_activity_count: MAYA_LOGGED_ACTIVITIES,
      }),
    ),
    http.post('/api/contacts', async ({ request }) => {
      const body = await request.json();
      sent.push({ method: 'POST', path: '/api/contacts', body });
      return HttpResponse.json(contact({ id: 8, name: 'Priya Raman' }), { status: 201 });
    }),
    http.patch('/api/contacts/:id', async ({ request }) => {
      const body = await request.json();
      sent.push({ method: 'PATCH', path: new URL(request.url).pathname, body });
      return HttpResponse.json(MAYA);
    }),
    http.delete('/api/contacts/:id', ({ request }) => {
      sent.push({ method: 'DELETE', path: new URL(request.url).pathname });
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

const open = (route = '/contacts') => renderWithProviders(<ContactsPage />, { route });
const mayaRow = () => screen.findByRole('row', { name: /Maya Chen/ });

// Text is pasted into the form, not typed: every key re-renders the whole form, so typing
// it one key at a time takes much of a test's one-second limit.
describe('ContactsPage', () => {
  it('lists contacts by name, with their organization, details and status', async () => {
    open();
    const row = within(await mayaRow());
    expect(row.getByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', '/contacts/5');
    expect(row.getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute(
      'href',
      '/organizations/7',
    );
    for (const text of ['Operations lead', 'maya@northwind.test', '555-0142', 'Lead']) {
      expect(row.getByText(text)).toBeInTheDocument();
    }
    const omar = within(screen.getByRole('row', { name: /Omar Haddad/ }));
    expect(omar.getAllByRole('link')).toHaveLength(1);
    expect(omar.getByText('Customer')).toBeInTheDocument();
    expect(Object.fromEntries(lastListRequest())).toEqual({
      sort: 'name',
      order: 'asc',
      page: '1',
      page_size: String(PAGE_SIZE),
    });
  });

  it('filters by status together with the search, and keeps both in the address', async () => {
    const { user, search } = open('/contacts?q=maya');
    await mayaRow();
    await user.click(screen.getByRole('radio', { name: 'Customer' }));
    await waitFor(() => expect(lastListRequest().get('status')).toBe('customer'));
    expect(lastListRequest().get('q')).toBe('maya');
    expect(search().get('status')).toBe('customer');
    expect(screen.queryByRole('row', { name: /Maya Chen/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'All' }));
    expect(await mayaRow()).toBeInTheDocument();
    expect(search().has('status')).toBe(false);
    expect(search().get('q')).toBe('maya');
  });

  it('offers to clear a filter that matches no contacts', async () => {
    const { user, search } = open('/contacts?status=qualified');
    expect(await screen.findByText('No contacts match this filter')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(await mayaRow()).toBeInTheDocument();
    expect(search().has('status')).toBe(false);
  });

  it('with no contacts yet, offers to add one', async () => {
    server.use(
      http.get('/api/contacts', () =>
        HttpResponse.json({ items: [], total: 0, page: 1, page_size: PAGE_SIZE }),
      ),
    );
    const { user } = open();
    const emptyState = within((await screen.findByText('No contacts yet')).parentElement!);
    await user.click(emptyState.getByRole('button', { name: 'Add contact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add contact' }));
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens a contact when its row is clicked', async () => {
    const { user, location } = open();
    await user.click(within(await mayaRow()).getByText('maya@northwind.test'));
    expect(location().pathname).toBe('/contacts/5');
  });

  it('adds a contact from the header', async () => {
    const { user } = open();
    await mayaRow();
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add contact' }));
    await user.click(dialog.getByRole('textbox', { name: 'Name' }));
    await user.paste('Priya Raman');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact added')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/api/contacts',
        body: {
          name: 'Priya Raman',
          email: null,
          phone: null,
          job_title: null,
          organization_id: null,
          status: 'lead',
        },
      },
    ]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('edits a contact from its row, sending only what changed', async () => {
    const { user } = open();
    await user.click(within(await mayaRow()).getByRole('button', { name: 'Edit Maya Chen' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit contact' }));
    const jobTitle = dialog.getByRole('textbox', { name: 'Job title' });
    expect(jobTitle).toHaveValue('Operations lead');
    await user.clear(jobTitle);
    await user.click(jobTitle);
    await user.paste('Head of operations');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact saved')).toBeInTheDocument();
    expect(sent).toEqual([
      { method: 'PATCH', path: '/api/contacts/5', body: { job_title: 'Head of operations' } },
    ]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes a contact after saying what happens to their deals and activities', async () => {
    const { user } = open();
    await user.click(within(await mayaRow()).getByRole('button', { name: 'Delete Maya Chen' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete contact' }));
    expect(
      await dialog.findByText(
        "Delete Maya Chen? This contact's 2 deals will stay, without a main contact. The 9 activities logged on this contact will be deleted.",
      ),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([{ method: 'DELETE', path: '/api/contacts/5' }]);
  });

  it("offers Retry when the server can't be reached", async () => {
    server.use(http.get('/api/contacts', () => HttpResponse.error(), { once: true }));
    const { user } = open();
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await mayaRow()).toBeInTheDocument();
  });
});
