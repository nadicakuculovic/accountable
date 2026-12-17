import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigationType } from 'react-router';
import { api, type Page } from '../api/client';
import { server } from '../test/server';
import { renderWithProviders } from '../test/render';
import { DataTable, type DataColumn } from './DataTable';
import { useTableState } from './useTableState';

type Row = { id: number; name: string; email: string };

const columns: DataColumn<Row>[] = [
  {
    id: 'name',
    header: 'Name',
    sortKey: 'name',
    cell: (row) => <a href={`#person-${row.id}`}>{row.name}</a>,
  },
  { id: 'email', header: 'Email', sortKey: 'email', cell: (row) => row.email },
];

let requests: URLSearchParams[] = [];
let total = 312;
// Every render of a full page of 25 rows takes tens of milliseconds, so the tests that
// don't need full pages use a few records.
const FEW_RECORDS = 3;
const rowClicks = vi.fn();

/** How many people a search finds: none for "acme", a few for "maya", everyone otherwise. */
function matchCount(q: string | null) {
  if (q === 'acme') return 0;
  if (q === 'maya') return FEW_RECORDS;
  return total;
}

function Harness() {
  const table = useTableState({ sort: 'name' });
  const query = useQuery({
    queryKey: ['test-contacts', table.params],
    queryFn: () => api<Page<Row>>('/api/contacts', { params: table.params }),
    placeholderData: keepPreviousData,
  });
  return (
    <DataTable
      columns={columns}
      table={table}
      data={query.data}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => query.refetch()}
      noun={{ singular: 'contact', plural: 'contacts' }}
      rowLabel={(row) => row.name}
      onRowClick={rowClicks}
      onEdit={() => {}}
      onDelete={() => {}}
      onAdd={() => {}}
      addLabel="Add contact"
    />
  );
}

beforeEach(() => {
  rowClicks.mockReset();
  requests = [];
  total = 312;
  server.use(
    http.get('/api/contacts', ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const page = Number(params.get('page') ?? 1);
      const size = Number(params.get('page_size') ?? 25);
      const count = matchCount(params.get('q'));
      const start = (page - 1) * size;
      const items = Array.from(
        { length: Math.max(0, Math.min(size, count - start)) },
        (_, index) => ({
          id: start + index + 1,
          name: `Person ${start + index + 1}`,
          email: `p${start + index + 1}@x.test`,
        }),
      );
      return HttpResponse.json({ items, total: count, page, page_size: size });
    }),
  );
});

const last = () => requests[requests.length - 1];

describe('DataTable', () => {
  // The first test in a file also pays for React's and Mantine's first render, so it's a
  // quick one. The search tests wait out the search delay on top of their own work.
  it('reads its state from the address', async () => {
    // Page 2 of 50 has two rows.
    total = 52;
    renderWithProviders(<Harness />, {
      route: '/contacts?q=chen&sort=email&order=desc&page=2&size=50',
    });
    await screen.findByText('Person 51');
    const params = requests[0];
    expect(Object.fromEntries(params)).toMatchObject({
      q: 'chen',
      sort: 'email',
      order: 'desc',
      page: '2',
      page_size: '50',
    });
    expect(screen.getByLabelText('Search contacts')).toHaveValue('chen');
    expect(screen.getByRole('columnheader', { name: /Email/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
  });

  it('searches 250 ms after typing stops, from page 1', async () => {
    // Page 3 has two rows, so each key re-renders two rows rather than 25.
    total = 52;
    const { user, search } = renderWithProviders(<Harness />, { route: '/contacts?page=3' });
    await screen.findByText('Person 51');
    expect(last().get('page')).toBe('3');

    await user.type(screen.getByLabelText('Search contacts'), 'maya');
    // Not straight away, and never one request per keystroke.
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(requests.some((params) => params.get('q') === 'maya')).toBe(false);

    await waitFor(() => expect(last().get('q')).toBe('maya'));
    expect(last().get('page')).toBe('1');
    expect(requests.filter((params) => params.has('q')).map((params) => params.get('q'))).toEqual([
      'maya',
    ]);
    expect(search().get('q')).toBe('maya');
    expect(search().has('page')).toBe(false);
  });

  it('sorts by a heading, reverses on a second click, and the arrow follows', async () => {
    total = FEW_RECORDS;
    const { user, search } = renderWithProviders(<Harness />, { route: '/contacts' });
    await screen.findByText('Person 1');
    const header = () => screen.getByRole('columnheader', { name: /Email/ });
    expect(header()).toHaveAttribute('aria-sort', 'none');
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );

    await user.click(within(header()).getByRole('button'));
    await waitFor(() => expect(last().get('sort')).toBe('email'));
    expect(last().get('order')).toBe('asc');
    expect(header()).toHaveAttribute('aria-sort', 'ascending');
    expect(within(header()).getByLabelText('A to Z')).toBeInTheDocument();

    await user.click(within(header()).getByRole('button'));
    await waitFor(() => expect(last().get('order')).toBe('desc'));
    expect(header()).toHaveAttribute('aria-sort', 'descending');
    expect(within(header()).getByLabelText('Z to A')).toBeInTheDocument();
    expect(search().get('sort')).toBe('email');
    expect(search().get('order')).toBe('desc');
  });

  it('pages, with the "1–25 of 312" line', async () => {
    const { user } = renderWithProviders(<Harness />, { route: '/contacts' });
    await screen.findByText('Person 1');
    expect(screen.getByText(/of/, { selector: '.table-range' })).toHaveTextContent('1–25 of 312');

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Person 26');
    expect(last().get('page')).toBe('2');
    expect(screen.getByText(/of/, { selector: '.table-range' })).toHaveTextContent('26–50 of 312');

    await user.click(screen.getByRole('button', { name: 'Page 13' }));
    await screen.findByText('Person 312');
    expect(screen.getByText(/of/, { selector: '.table-range' })).toHaveTextContent(
      '301–312 of 312',
    );
  });

  it('while the next page loads, says so and keeps the line in step with the rows shown', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let asked = false;
    server.use(
      http.get('/api/contacts', async ({ request }) => {
        // Hold page 2, then let the usual handler answer.
        if (new URL(request.url).searchParams.get('page') !== '2') return;
        asked = true;
        await held;
      }),
    );
    const { user } = renderWithProviders(<Harness />, { route: '/contacts' });
    await screen.findByText('Person 1');
    const table = () => screen.getByRole('table');
    const range = () => screen.getByText(/of/, { selector: '.table-range' });
    expect(table()).not.toHaveAttribute('aria-busy');

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(asked).toBe(true));
    expect(screen.getByText('Person 1')).toBeInTheDocument();
    expect(range()).toHaveTextContent('1–25 of 312');
    expect(table()).toHaveAttribute('aria-busy', 'true');

    release();
    await screen.findByText('Person 26');
    expect(range()).toHaveTextContent('26–50 of 312');
    expect(table()).not.toHaveAttribute('aria-busy');
  });

  it('moves to the last page when its own page has no rows left, such as after a delete', async () => {
    total = 80;
    function NavigationType() {
      return <span data-testid="navigation-type">{useNavigationType()}</span>;
    }
    const { queryClient, search } = renderWithProviders(
      <>
        <Harness />
        <NavigationType />
      </>,
      { route: '/contacts?page=4' },
    );
    await screen.findByText('Person 80');

    // The five rows on page 4 are deleted, and the table refreshes.
    total = 75;
    await queryClient.invalidateQueries();

    await screen.findByText('Person 51');
    expect(search().get('page')).toBe('3');
    expect(screen.getByText(/of/, { selector: '.table-range' })).toHaveTextContent('51–75 of 75');
    // Replaced, not added, so Back doesn't lead to the empty page again.
    expect(screen.getByTestId('navigation-type')).toHaveTextContent('REPLACE');
  });

  it('says when there are no records yet', async () => {
    total = 0;
    renderWithProviders(<Harness />, { route: '/contacts' });
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add contact' })).toBeInTheDocument();
  });

  it('says when nothing matches, with a way to clear the search', async () => {
    total = FEW_RECORDS;
    const { user, search } = renderWithProviders(<Harness />, { route: '/contacts?q=acme' });
    expect(await screen.findByText('No contacts match “acme”')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    await screen.findByText('Person 1');
    expect(search().has('q')).toBe(false);
  });

  it('opens a row on click, but leaves links in the row to themselves', async () => {
    total = FEW_RECORDS;
    const { user } = renderWithProviders(<Harness />, { route: '/contacts' });
    const link = await screen.findByRole('link', { name: 'Person 2' });
    await user.click(link);
    expect(rowClicks).not.toHaveBeenCalled();
    await user.click(screen.getByText('p2@x.test'));
    expect(rowClicks).toHaveBeenCalledTimes(1);
    expect(rowClicks.mock.calls[0][0]).toMatchObject({ id: 2 });
  });
});
