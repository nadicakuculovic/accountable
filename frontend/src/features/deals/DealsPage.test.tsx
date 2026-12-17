import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { DealsPage } from './DealsPage';
import { deal, dealChanged } from './fixtures';

const PAGE_SIZE = 25;
const FLEET = deal({ logged_activity_count: 6 });
const DOCK = deal({
  id: 32,
  name: 'Dock scheduling',
  contact_id: null,
  contact_name: null,
  stage: 'qualified',
  value: 31300,
  probability: 20,
  expected_revenue: 6260,
  close_date: '2026-11-30',
  is_late: true,
});
const ORPHAN = deal({
  id: 33,
  name: 'Warehouse audit',
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  close_date: null,
});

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
    http.get('/api/deals', ({ request }) => {
      listRequests.push(new URL(request.url).searchParams);
      const items = [FLEET, DOCK, ORPHAN];
      return HttpResponse.json({ items, total: items.length, page: 1, page_size: PAGE_SIZE });
    }),
    http.get('/api/deals/31', () => HttpResponse.json(FLEET)),
    http.patch('/api/deals/:id', async ({ request }) => {
      const body = await request.json();
      sent.push({ method: 'PATCH', path: new URL(request.url).pathname, body });
      return HttpResponse.json(dealChanged());
    }),
    http.delete('/api/deals/:id', ({ request }) => {
      sent.push({ method: 'DELETE', path: new URL(request.url).pathname });
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

const open = (route = '/deals') => renderWithProviders(<DealsPage />, { route });
const fleetRow = () => screen.findByRole('row', { name: /Fleet telematics rollout/ });

describe('DealsPage', () => {
  it('shows every column, with links to the organization and main contact', async () => {
    open();
    const fleet = within(await fleetRow());
    expect(fleet.getByRole('link', { name: 'Fleet telematics rollout' })).toHaveAttribute(
      'href',
      '/deals/31',
    );
    expect(fleet.getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute(
      'href',
      '/organizations/7',
    );
    expect(fleet.getByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', '/contacts/5');
    for (const text of ['Proposal', '$54,000', '40%', '$21,600', 'Jan 9, 2027']) {
      expect(fleet.getByText(text)).toBeInTheDocument();
    }
    expect(fleet.queryByText('Late')).not.toBeInTheDocument();
    // A deal whose organization was deleted has only its own link, and no close date.
    const orphan = within(screen.getByRole('row', { name: /Warehouse audit/ }));
    expect(orphan.getAllByRole('link')).toHaveLength(1);
  });

  it('marks a late close date with the Late badge', async () => {
    open();
    const dock = within(await screen.findByRole('row', { name: /Dock scheduling/ }));
    expect(dock.getByText('Nov 30, 2026')).toBeInTheDocument();
    expect(dock.getByText('Late')).toBeInTheDocument();
  });

  it('sorts by expected revenue when that heading is clicked', async () => {
    const { user, search } = open();
    await fleetRow();
    await user.click(screen.getByRole('button', { name: 'Expected revenue' }));
    await waitFor(() => expect(lastListRequest().get('sort')).toBe('expected_revenue'));
    expect(search().get('sort')).toBe('expected_revenue');
  });

  it('opens a deal when its row is clicked', async () => {
    const { user, location } = open();
    await user.click(within(await fleetRow()).getByText('$21,600'));
    expect(location().pathname).toBe('/deals/31');
  });

  it('opens an empty deal form from the header', async () => {
    const { user } = open();
    await fleetRow();
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add deal' }));
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('with no deals yet, offers to add one', async () => {
    server.use(
      http.get('/api/deals', () =>
        HttpResponse.json({ items: [], total: 0, page: 1, page_size: PAGE_SIZE }),
      ),
    );
    const { user } = open();
    const emptyState = within((await screen.findByText('No deals yet')).parentElement!);
    await user.click(emptyState.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeInTheDocument();
  });

  it('edits a deal from its row, sending only what changed', async () => {
    const { user } = open();
    await user.click(
      within(await fleetRow()).getByRole('button', { name: 'Edit Fleet telematics rollout' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit deal' }));
    // Pasted, not typed: every key re-renders the whole form, which is slow in a test.
    await user.click(dialog.getByRole('textbox', { name: 'Name' }));
    await user.paste(' phase 2');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Deal saved')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: 'PATCH',
        path: '/api/deals/31',
        body: { name: 'Fleet telematics rollout phase 2' },
      },
    ]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes a deal after saying what happens to its activities', async () => {
    const { user } = open();
    await user.click(
      within(await fleetRow()).getByRole('button', { name: 'Delete Fleet telematics rollout' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete deal' }));
    expect(
      await dialog.findByText(
        'Delete Fleet telematics rollout? The 6 activities logged on this deal will be deleted.',
      ),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([{ method: 'DELETE', path: '/api/deals/31' }]);
  });

  it("offers Retry when the server can't be reached", async () => {
    server.use(http.get('/api/deals', () => HttpResponse.error(), { once: true }));
    const { user } = open();
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await fleetRow()).toBeInTheDocument();
  });
});
