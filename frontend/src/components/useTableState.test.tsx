import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { useTableState } from './useTableState';

type Defaults = Parameters<typeof useTableState>[0];

function renderTableState(route: string, defaults?: Defaults) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
  );
  const { result } = renderHook(
    () => ({ table: useTableState(defaults), location: useLocation() }),
    { wrapper },
  );
  return {
    table: () => result.current.table,
    address: () => Object.fromEntries(new URLSearchParams(result.current.location.search)),
  };
}

describe('useTableState', () => {
  it("falls back to the defaults for values in the address it can't use", () => {
    const { table } = renderTableState('/contacts?size=33&page=-2&order=sideways');
    expect(table()).toMatchObject({ q: '', sort: 'name', order: 'asc', page: 1, size: 25 });
    expect(table().params).toEqual({ q: '', sort: 'name', order: 'asc', page: 1, page_size: 25 });
  });

  it('filters by status from page 1, and sends the status with the params', () => {
    const { table, address } = renderTableState('/contacts?page=3');
    act(() => table().setStatus('customer'));
    expect(address()).toEqual({ status: 'customer' });
    expect(table().params).toMatchObject({ status: 'customer', page: 1 });

    act(() => table().setStatus(''));
    expect(address()).toEqual({});
    expect(table().params).not.toHaveProperty('status');
  });

  it('changes the page size from page 1, leaving the usual 25 out of the address', () => {
    const { table, address } = renderTableState('/contacts?page=4');
    act(() => table().setSize(100));
    expect(address()).toEqual({ size: '100' });
    expect(table().params).toMatchObject({ page: 1, page_size: 100 });

    act(() => table().setSize(25));
    expect(address()).toEqual({});
  });

  it("starts from the table's own default order, and keeps only a different one in the address", () => {
    const { table, address } = renderTableState('/deals', { sort: 'close_date', order: 'desc' });
    expect(table()).toMatchObject({ sort: 'close_date', order: 'desc' });

    act(() => table().setSort('close_date'));
    expect(address()).toEqual({ order: 'asc' });
    act(() => table().setSort('close_date'));
    expect(address()).toEqual({});

    act(() => table().setSort('value'));
    expect(address()).toEqual({ sort: 'value', order: 'asc' });
  });
});
