import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

export const PAGE_SIZES = [25, 50, 100] as const;

export type TableState = {
  q: string;
  sort: string;
  order: 'asc' | 'desc';
  page: number;
  size: number;
  status: string;
};

export type TableControls = TableState & {
  setQ: (q: string) => void;
  setSort: (sort: string) => void;
  /** With replace, the new page takes the current history entry's place. */
  setPage: (page: number, options?: { replace?: boolean }) => void;
  setSize: (size: number) => void;
  setStatus: (status: string) => void;
  /** The list endpoint's params for this state. */
  params: Record<string, string | number>;
};

/** A table's search, sort, page, size and filter, kept in the address: ?q=&sort=&order=&page=&size=&status= */
export function useTableState(
  defaults: { sort: string; order?: 'asc' | 'desc' } = { sort: 'name' },
): TableControls {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultOrder = defaults.order ?? 'asc';

  const state: TableState = useMemo(() => {
    const size = Number(searchParams.get('size'));
    const page = Number(searchParams.get('page'));
    const order = searchParams.get('order');
    return {
      q: searchParams.get('q') ?? '',
      sort: searchParams.get('sort') || defaults.sort,
      order: order === 'asc' || order === 'desc' ? order : defaultOrder,
      page: Number.isInteger(page) && page > 0 ? page : 1,
      size: (PAGE_SIZES as readonly number[]).includes(size) ? size : 25,
      status: searchParams.get('status') ?? '',
    };
  }, [searchParams, defaults.sort, defaultOrder]);

  const update = useCallback(
    (changes: Partial<TableState>, { replace = false }: { replace?: boolean } = {}) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            const isDefault =
              value === '' ||
              (key === 'page' && value === 1) ||
              (key === 'size' && value === 25) ||
              (key === 'sort' && value === defaults.sort) ||
              (key === 'order' && value === defaultOrder);
            if (isDefault) next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace },
      );
    },
    [setSearchParams, defaults.sort, defaultOrder],
  );

  return {
    ...state,
    setQ: (q) => update({ q, page: 1 }),
    setSort: (sort) =>
      update(
        sort === state.sort
          ? { order: state.order === 'asc' ? 'desc' : 'asc', page: 1 }
          : { sort, order: 'asc', page: 1 },
      ),
    setPage: (page, options) => update({ page }, options),
    setSize: (size) => update({ size, page: 1 }),
    setStatus: (status) => update({ status, page: 1 }),
    params: {
      q: state.q,
      sort: state.sort,
      order: state.order,
      page: state.page,
      page_size: state.size,
      ...(state.status ? { status: state.status } : {}),
    },
  };
}
