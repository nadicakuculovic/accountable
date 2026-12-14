import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActionIcon, Button, Loader, Pagination, Select, TextInput } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconPencil, IconSearch, IconTrash, IconX } from '@tabler/icons-react';
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table';
import { isUnreachable, type Page } from '../api/client';
import { ServerUnreachable } from './ServerUnreachable';
import { PAGE_SIZES, type TableControls } from './useTableState';
import './DataTable.css';

export const SEARCH_DELAY_MS = 250;

export type DataColumn<T> = {
  id: string;
  header: string;
  /** The list endpoint's sort key. Without one, the heading can't be clicked. */
  sortKey?: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  width?: number | string;
};

type Props<T extends { id: number }> = {
  columns: DataColumn<T>[];
  table: TableControls;
  data: Page<T> | undefined;
  isLoading: boolean;
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** "contact" and "contacts", for the search box and the empty states. */
  noun: { singular: string; plural: string };
  /** A row's name, for the Edit and Delete labels. */
  rowLabel: (row: T) => string;
  onRowClick: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  onAdd: () => void;
  addLabel: string;
  /** Filters shown beside the search box, such as the contact status. */
  filters?: ReactNode;
  filtered?: boolean;
  onClearFilters?: () => void;
};

const features = tableFeatures({});
const emptyRows: never[] = [];

export function DataTable<T extends { id: number }>({
  columns,
  table: state,
  data,
  isLoading,
  isFetching = false,
  error,
  onRetry,
  noun,
  rowLabel,
  onRowClick,
  onEdit,
  onDelete,
  onAdd,
  addLabel,
  filters,
  filtered = false,
  onClearFilters,
}: Props<T>) {
  const [input, setInput] = useState(state.q);

  // The address changed (back, forward, a link): show its search text.
  useEffect(() => {
    setInput(state.q);
  }, [state.q]);

  // Search 250 ms after typing stops, from page 1.
  useEffect(() => {
    const next = input.trim();
    if (next === state.q) return;
    const timer = setTimeout(() => state.setQ(next), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  // A page can be left with no rows, such as after deleting its last one, or from an old link.
  // Go to the last page that has rows. Replace the address, so Back doesn't lead here again.
  useEffect(() => {
    if (!data || data.items.length > 0 || data.total === 0 || data.page <= 1) return;
    state.setPage(Math.ceil(data.total / data.page_size), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const tanstackColumns = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>();
    return helper.columns(
      columns.map((column) =>
        helper.display({
          id: column.id,
          header: column.header,
          cell: ({ row }) => column.cell(row.original),
        }),
      ),
    );
  }, [columns]);

  const rows = (data?.items ?? emptyRows) as T[];
  const reactTable = useTable({ features, columns: tanstackColumns, data: rows });
  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns]);

  if (error && isUnreachable(error)) {
    return <ServerUnreachable onRetry={() => onRetry?.()} retrying={isFetching} />;
  }

  const total = data?.total ?? 0;
  // The line describes the rows on screen. While the next page loads, those are still the last page's rows.
  const shownPage = data?.page ?? state.page;
  const shownSize = data?.page_size ?? state.size;
  const first = total === 0 ? 0 : (shownPage - 1) * shownSize + 1;
  const last = Math.min(shownPage * shownSize, total);
  const pages = Math.max(1, Math.ceil(total / state.size));

  let empty: ReactNode = null;
  if (!isLoading && data && total === 0) {
    if (state.q) {
      empty = (
        <div className="table-empty">
          <p className="serif table-empty-line">
            No {noun.plural} match “{state.q}”
          </p>
          <Button variant="default" leftSection={<IconX size={16} />} onClick={() => setInput('')}>
            Clear search
          </Button>
        </div>
      );
    } else if (filtered) {
      empty = (
        <div className="table-empty">
          <p className="serif table-empty-line">No {noun.plural} match this filter</p>
          <Button variant="default" onClick={onClearFilters}>
            Clear filter
          </Button>
        </div>
      );
    } else {
      empty = (
        <div className="table-empty">
          <p className="serif table-empty-line">No {noun.plural} yet</p>
          <Button onClick={onAdd}>{addLabel}</Button>
        </div>
      );
    }
  }

  return (
    <div className="panel table-panel">
      <div className="table-toolbar">
        <TextInput
          className="table-search"
          leftSection={<IconSearch size={16} stroke={1.75} />}
          rightSection={isFetching && !isLoading ? <Loader size={14} color="slate" /> : null}
          placeholder={`Search ${noun.plural}`}
          aria-label={`Search ${noun.plural}`}
          value={input}
          onChange={(event) => setInput(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setInput('');
          }}
        />
        {filters}
      </div>

      {empty ?? (
        <div className="table-scroll">
          <table className="data-table" aria-busy={isFetching || undefined}>
            <thead>
              {reactTable.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const column = byId.get(header.column.id)!;
                    const active = column.sortKey !== undefined && column.sortKey === state.sort;
                    const direction = active ? (state.order === 'asc' ? 'ascending' : 'descending') : undefined;
                    return (
                      <th
                        key={header.id}
                        aria-sort={column.sortKey ? (direction ?? 'none') : undefined}
                        style={{ width: column.width, textAlign: column.align ?? 'left' }}
                      >
                        {column.sortKey ? (
                          <button
                            type="button"
                            className={`th-sort${active ? ' is-active' : ''}`}
                            onClick={() => state.setSort(column.sortKey!)}
                          >
                            {column.header}
                            {active ? (
                              state.order === 'asc' ? (
                                <IconArrowUp size={14} stroke={2.25} aria-label="A to Z" />
                              ) : (
                                <IconArrowDown size={14} stroke={2.25} aria-label="Z to A" />
                              )
                            ) : null}
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    );
                  })}
                  <th className="th-actions">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {isLoading && !data
                ? Array.from({ length: 6 }, (_, index) => (
                    <tr key={index} className="row-loading" aria-hidden>
                      <td colSpan={columns.length + 1}>
                        <span className="skeleton-bar" />
                      </td>
                    </tr>
                  ))
                : reactTable.getRowModel().rows.map((row) => (
                    <tr
                      key={row.original.id}
                      className="row-link"
                      onClick={(event) => {
                        // A link or button in the row does its own thing; opening the row too
                        // would add a second history entry and break Back.
                        if ((event.target as HTMLElement).closest('a, button')) return;
                        onRowClick(row.original);
                      }}
                    >
                      {row.getAllCells().map((cell) => {
                        const column = byId.get(cell.column.id)!;
                        return (
                          <td key={cell.id} style={{ textAlign: column.align ?? 'left' }}>
                            <reactTable.FlexRender cell={cell} />
                          </td>
                        );
                      })}
                      <td className="td-actions" onClick={(event) => event.stopPropagation()}>
                        <ActionIcon
                          variant="subtle"
                          color="slate"
                          aria-label={`Edit ${rowLabel(row.original)}`}
                          onClick={() => onEdit(row.original)}
                        >
                          <IconPencil size={16} stroke={1.75} />
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          color="danger"
                          aria-label={`Delete ${rowLabel(row.original)}`}
                          onClick={() => onDelete(row.original)}
                        >
                          <IconTrash size={16} stroke={1.75} />
                        </ActionIcon>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {total > 0 ? (
        <div className="table-footer">
          <span className="table-range" aria-live="polite">
            <span className="num">{first}</span>–<span className="num">{last}</span> of <span className="num">{total}</span>
          </span>
          <div className="table-paging">
            <Select
              aria-label="Rows per page"
              data={PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} rows` }))}
              value={String(state.size)}
              onChange={(value) => value && state.setSize(Number(value))}
              allowDeselect={false}
              w={110}
              size="sm"
              comboboxProps={{ shadow: 'md' }}
            />
            {pages > 1 ? (
              <Pagination
                total={pages}
                value={Math.min(state.page, pages)}
                onChange={state.setPage}
                size="sm"
                getControlProps={(control) => ({
                  'aria-label': control === 'previous' ? 'Previous page' : control === 'next' ? 'Next page' : control,
                })}
                getItemProps={(page) => ({ 'aria-label': `Page ${page}` })}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
