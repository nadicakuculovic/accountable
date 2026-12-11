import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import type { Activity } from './api';
import { Timeline } from './Timeline';

function activity(fields: Partial<Activity>): Activity {
  return {
    id: 1,
    type: 'note',
    description: 'A note',
    occurred_at: '2026-12-10T09:00:00Z',
    logged_on: 'deal',
    contact_id: 5,
    contact_name: 'Maya Chen',
    deal_id: 31,
    deal_name: 'Fleet telematics rollout',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: '2026-12-10T09:00:00Z',
    updated_at: '2026-12-10T09:00:00Z',
    ...fields,
  };
}

const ENTRIES = [
  activity({ id: 3, type: 'stage_change', description: 'Moved from Proposal to Negotiation', from_stage: 'proposal', to_stage: 'negotiation' }),
  activity({ id: 2, type: 'note', description: 'Send the revised quote', follow_up_date: '2026-12-20' }),
  activity({ id: 1, type: 'call', description: 'Agreed the scope', follow_up_date: '2026-12-01', done: true }),
];

let patches: { id: string; body: unknown }[] = [];
let pages: string[] = [];

beforeEach(() => {
  patches = [];
  pages = [];
  server.use(
    http.get('/api/activities', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page') ?? 1);
      pages.push(String(page));
      return HttpResponse.json({ items: page === 1 ? ENTRIES : [activity({ id: 99, description: 'An older note' })], total: 51, page, page_size: 50 });
    }),
    http.patch('/api/activities/:id', async ({ params, request }) => {
      patches.push({ id: String(params.id), body: await request.json() });
      return HttpResponse.json(ENTRIES.find((entry) => String(entry.id) === params.id));
    }),
  );
});

const scope = { kind: 'deal' as const, dealId: 31, mainContact: { id: 5, name: 'Maya Chen' } };

function entry(text: string) {
  return screen.getAllByRole('listitem').find((item) => item.textContent?.includes(text))!;
}

describe('Timeline', () => {
  it('shows a menu on logged activity, but not on stage-change entries', async () => {
    renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Moved from Proposal to Negotiation');
    expect(within(entry('Moved from Proposal')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(entry('Send the revised quote')).getByRole('button', { name: 'Note options' })).toBeInTheDocument();
    expect(within(entry('Agreed the scope')).getByRole('button', { name: 'Call options' })).toBeInTheDocument();
  });

  it('links each entry to the other record', async () => {
    renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Send the revised quote');
    expect(within(entry('Send the revised quote')).getByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', '/contacts/5');
  });

  it('marks a follow-up done, and not done again', async () => {
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Send the revised quote');
    await user.click(within(entry('Send the revised quote')).getByRole('checkbox', { name: 'Done' }));
    await user.click(within(entry('Agreed the scope')).getByRole('checkbox', { name: 'Done' }));
    await waitFor(() => expect(patches).toHaveLength(2));
    expect(patches).toEqual([
      { id: '2', body: { done: true } },
      { id: '1', body: { done: false } },
    ]);
  });

  it('shows more after 50 entries', async () => {
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    await user.click(await screen.findByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('An older note')).toBeInTheDocument();
    expect(pages).toEqual(['1', '2']);
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });
});
