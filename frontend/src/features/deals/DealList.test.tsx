import { beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import type { Deal } from './api';
import { DealList } from './DealList';
import { deal } from './fixtures';

const RECORD_LIST_SIZE = 100;

let requests: URLSearchParams[] = [];

/** The organization's deals: these items, out of this many in all. */
function serve(items: Deal[], total = items.length) {
  server.use(
    http.get('/api/deals', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({ items, total, page: 1, page_size: RECORD_LIST_SIZE });
    }),
  );
}

beforeEach(() => {
  requests = [];
});

const open = () => renderWithProviders(<DealList filter={{ organization_id: 7 }} />);

describe('DealList', () => {
  it('shows each deal with its stage, value and close date, latest close date first', async () => {
    serve([
      deal({ id: 31, close_date: '2027-01-09' }),
      deal({
        id: 32,
        name: 'Dock scheduling',
        stage: 'qualified',
        value: 31300,
        close_date: '2026-11-30',
        is_late: true,
      }),
    ]);
    open();
    expect(screen.getByText('Loading deals…')).toBeInTheDocument();
    const dock = within(await screen.findByRole('row', { name: /Dock scheduling/ }));
    expect(dock.getByRole('link', { name: 'Dock scheduling' })).toHaveAttribute(
      'href',
      '/deals/32',
    );
    for (const text of ['Qualified', '$31,300', 'Nov 30, 2026', 'Late']) {
      expect(dock.getByText(text)).toBeInTheDocument();
    }
    const fleet = within(screen.getByRole('row', { name: /Fleet telematics rollout/ }));
    expect(fleet.getByText('Jan 9, 2027')).toBeInTheDocument();
    expect(fleet.queryByText('Late')).not.toBeInTheDocument();
    expect(Object.fromEntries(requests[0])).toEqual({
      organization_id: '7',
      sort: 'close_date',
      order: 'desc',
      page_size: String(RECORD_LIST_SIZE),
    });
  });

  it('says when it shows only some of the deals', async () => {
    const total = 140;
    serve(
      Array.from({ length: RECORD_LIST_SIZE }, (_, index) =>
        deal({ id: index + 1, name: `Deal ${index + 1}` }),
      ),
      total,
    );
    open();
    expect(await screen.findByText('Showing 100 of 140')).toBeInTheDocument();
  });

  it('says when there are no deals yet', async () => {
    serve([]);
    open();
    expect(await screen.findByText('No deals yet')).toBeInTheDocument();
  });
});
