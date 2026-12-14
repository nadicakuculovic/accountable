import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { ApiError, UNREACHABLE_MESSAGE, type Page } from '../api/client';
import { renderWithProviders } from '../test/render';
import { DataTable, type DataColumn } from './DataTable';
import { useTableState } from './useTableState';

type Row = { id: number; name: string; email: string };
type TableProps = ComponentProps<typeof DataTable<Row>>;

const PAGE_SIZE = 25;
const MAYA = { id: 5, name: 'Maya Chen', email: 'maya@northwind.test' };
const OMAR = { id: 6, name: 'Omar Haddad', email: 'omar@brightfold.test' };

const columns: DataColumn<Row>[] = [
  { id: 'name', header: 'Name', sortKey: 'name', cell: (row) => row.name },
  { id: 'email', header: 'Email', cell: (row) => row.email },
];

function pageOf(items: Row[]): Page<Row> {
  return { items, total: items.length, page: 1, page_size: PAGE_SIZE };
}

function renderTable(props: Partial<TableProps> = {}, route = '/contacts') {
  const handlers = {
    onRowClick: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onAdd: vi.fn(),
    onRetry: vi.fn(),
    onClearFilters: vi.fn(),
  };
  function Harness() {
    const table = useTableState({ sort: 'name' });
    return (
      <DataTable
        columns={columns}
        table={table}
        data={pageOf([MAYA, OMAR])}
        isLoading={false}
        noun={{ singular: 'contact', plural: 'contacts' }}
        rowLabel={(row) => row.name}
        addLabel="Add contact"
        {...handlers}
        {...props}
      />
    );
  }
  return { ...renderWithProviders(<Harness />, { route }), ...handlers };
}

describe('DataTable states', () => {
  it("offers Retry in place of the table when the server can't be reached", async () => {
    const { user, onRetry } = renderTable({
      data: undefined,
      error: new ApiError('unreachable', 0, UNREACHABLE_MESSAGE),
    });
    expect(screen.getByRole('alert')).toHaveTextContent(UNREACHABLE_MESSAGE);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows the headings without rows or a range line while the first page loads', () => {
    renderTable({ data: undefined, isLoading: true, isFetching: true });
    expect(screen.getByRole('columnheader', { name: /Name/ })).toBeInTheDocument();
    expect(screen.queryByText('Maya Chen')).not.toBeInTheDocument();
    expect(screen.queryByText(/of/, { selector: '.table-range' })).not.toBeInTheDocument();
  });

  it('says when nothing matches the filter, with a way to clear it', async () => {
    const { user, onClearFilters } = renderTable({ data: pageOf([]), filtered: true });
    expect(screen.getByText('No contacts match this filter')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it('adds a record from the empty table', async () => {
    const { user, onAdd } = renderTable({ data: pageOf([]) });
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('clears the search with Esc', async () => {
    const { user, search } = renderTable({}, '/contacts?q=maya');
    const box = screen.getByRole('textbox', { name: 'Search contacts' });
    expect(box).toHaveValue('maya');
    await user.click(box);
    await user.keyboard('{Escape}');
    expect(box).toHaveValue('');
    await waitFor(() => expect(search().has('q')).toBe(false));
  });

  it("names each row's Edit and Delete after it, without opening the row", async () => {
    const { user, onEdit, onDelete, onRowClick } = renderTable();
    await user.click(screen.getByRole('button', { name: 'Edit Omar Haddad' }));
    await user.click(screen.getByRole('button', { name: 'Delete Maya Chen' }));
    expect(onEdit).toHaveBeenCalledWith(OMAR);
    expect(onDelete).toHaveBeenCalledWith(MAYA);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('changes the rows per page, from page 1', async () => {
    const { user, search } = renderTable({}, '/contacts?page=2');
    await user.click(screen.getByRole('combobox', { name: 'Rows per page' }));
    await user.click(await screen.findByRole('option', { name: '50 rows' }));
    expect(search().get('size')).toBe('50');
    expect(search().has('page')).toBe(false);
  });
});
