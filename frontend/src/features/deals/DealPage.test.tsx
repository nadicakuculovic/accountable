import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import type { DealDetail } from './api';
import { DealPage } from './DealPage';
import { deal } from './fixtures';

const LATE_DEAL = deal({
  stage: 'negotiation',
  probability: 70,
  expected_revenue: 37800,
  close_date: '2026-11-30',
  is_late: true,
  logged_activity_count: 6,
});
const LIST_PAGE = 'All deals';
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

let timelineRequests: URLSearchParams[] = [];
let deletes: string[] = [];

function serve(record: DealDetail = LATE_DEAL) {
  server.use(
    http.get('/api/deals/31', () => HttpResponse.json(record)),
    http.get('/api/activities', ({ request }) => {
      timelineRequests.push(new URL(request.url).searchParams);
      return HttpResponse.json({ items: [], total: 0, page: 1, page_size: TIMELINE_PAGE_SIZE });
    }),
    http.delete('/api/deals/31', ({ request }) => {
      deletes.push(new URL(request.url).pathname);
      return new HttpResponse(null, { status: 204 });
    }),
  );
}

beforeEach(() => {
  timelineRequests = [];
  deletes = [];
});

function open(route = '/deals/31') {
  return renderWithProviders(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/deals" element={<p>{LIST_PAGE}</p>} />
    </Routes>,
    { route },
  );
}

const title = () => screen.findByRole('heading', { level: 1, name: /Fleet telematics rollout/ });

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

async function openDeleteDialog(user: ReturnType<typeof open>['user']) {
  await title();
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Delete deal' }));
  await dialog.findByText(/^Delete Fleet telematics rollout\?/);
  return dialog;
}

describe('DealPage', () => {
  it('shows the stage, links, figures and a late close date', async () => {
    serve();
    open();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    const heading = await title();
    expect(heading).toHaveTextContent('Negotiation');
    expect(heading).toHaveTextContent('Late');
    expect(within(fact('Organization')).getByRole('link')).toHaveAttribute(
      'href',
      '/organizations/7',
    );
    expect(within(fact('Main contact')).getByRole('link')).toHaveAttribute('href', '/contacts/5');
    expect(fact('Stage')).toHaveTextContent('Negotiation');
    expect(fact('Value')).toHaveTextContent('$54,000');
    expect(fact('Probability of close')).toHaveTextContent('70%');
    expect(fact('Expected revenue')).toHaveTextContent('$37,800');
    expect(within(fact('Close date')).getByText('Nov 30, 2026')).toBeInTheDocument();
    expect(within(fact('Close date')).getByText('Late')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Negotiation', pressed: true })).toBeInTheDocument();
    expect(timelineRequests[0].get('deal_id')).toBe('31');
  });

  it('marks a missing organization, contact and close date as not set', async () => {
    serve(
      deal({
        organization_id: null,
        organization_name: null,
        contact_id: null,
        contact_name: null,
        close_date: null,
      }),
    );
    open();
    expect(await title()).not.toHaveTextContent('Late');
    for (const label of ['Organization', 'Main contact', 'Close date']) {
      expect(fact(label)).toHaveTextContent('Not set');
    }
  });

  it('ends its details with who added it and who last changed it, with the dates', async () => {
    serve(deal(ADDED_AND_CHANGED));
    open();
    await title();
    expect(detailsEnd().getByText('Added by Alex Rivera, Dec 11, 2026')).toBeInTheDocument();
    expect(detailsEnd().getByText('Last changed by Jordan Lee, Dec 15, 2026')).toBeInTheDocument();
  });

  it('opens the deal in the edit form', async () => {
    serve();
    const { user } = open();
    await title();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit deal' }));
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Fleet telematics rollout');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deletes the deal after confirming, then goes back to the list', async () => {
    serve();
    const { user, location } = open();
    const dialog = await openDeleteDialog(user);
    expect(
      dialog.getByText(
        'Delete Fleet telematics rollout? The 6 activities logged on this deal will be deleted.',
      ),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(LIST_PAGE)).toBeInTheDocument();
    expect(location().pathname).toBe('/deals');
    expect(deletes).toEqual(['/api/deals/31']);
  });

  it('stays on the deal when the delete fails', async () => {
    serve();
    server.use(
      http.delete('/api/deals/31', () =>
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
    expect(location().pathname).toBe('/deals/31');
  });

  it("says when the deal doesn't exist, with a link back to the list", async () => {
    server.use(
      http.get('/api/deals/31', () =>
        HttpResponse.json({ detail: 'Deal not found' }, { status: 404 }),
      ),
    );
    open();
    expect(
      await screen.findByText("This deal doesn't exist. It may have been deleted."),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to deals' })).toHaveAttribute('href', '/deals');
  });

  it('treats an address without a deal number as a missing deal', () => {
    open('/deals/fleet');
    expect(
      screen.getByText("This deal doesn't exist. It may have been deleted."),
    ).toBeInTheDocument();
  });

  it("offers Retry when the server can't be reached", async () => {
    serve();
    server.use(http.get('/api/deals/31', () => HttpResponse.error(), { once: true }));
    const { user } = open();
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await title()).toBeInTheDocument();
  });

  it("says when the sign-in service can't be reached, and offers Retry", async () => {
    server.use(
      http.get('/api/deals/31', () =>
        HttpResponse.json({ detail: SIGN_IN_UNREACHABLE }, { status: SERVICE_UNAVAILABLE }),
      ),
    );
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent(SIGN_IN_UNREACHABLE);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
