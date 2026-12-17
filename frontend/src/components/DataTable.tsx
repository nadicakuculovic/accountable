import {
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ActionIcon, Button, Loader, Pagination, Select, TextInput } from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconPencil,
  IconSearch,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table';
import { isUnreachable, type Page } from '../api/client';
import { ServerUnreachable } from './ServerUnreachable';
import { PAGE_SIZES, type TableControls } from './useTableState';
import './DataTable.css';

export const SEARCH_DELAY_MS = 250;
const LOADING_ROW_COUNT = 6;

export type DataColumn<T> = {
  id: string;
  header: string;
  /** The list endpoint's sort key. Without one, the heading can't be clicked. */
  sortKey?: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  width?: number | string;
};

/** "contact" and "contacts", for the search box and the empty states. */
type Noun = { singular: string; plural: string };

type RowActions<T> = {
  /** A row's name, for the Edit and Delete labels. */
  rowLabel: (row: T) => string;
  onRowClick: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
};

type Props<T extends { id: number }> = RowActions<T> & {
  columns: DataColumn<T>[];
  table: TableControls;
  data: Page<T> | undefined;
  isLoading: boolean;
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  noun: Noun;
  onAdd: () => void;
  addLabel: string;
  /** Filters shown beside the search box, such as the contact status. */
  filters?: ReactNode;
  filtered?: boolean;
  onClearFilters?: () => void;
};

const features = tableFeatures({});
const emptyRows: never[] = [];
const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/** The search box's text. It follows the address, and searches once typing stops. */
function useSearchText(state: TableControls) {
  const [input, setInput] = useState(state.q);
  const [addressQ, setAddressQ] = useState(state.q);
  // The address changed (back, forward, a link): show its search text.
  if (state.q !== addressQ) {
    setAddressQ(state.q);
    setInput(state.q);
  }

  const search = useEffectEvent((q: string) => state.setQ(q));
  // Search 250 ms after typing stops, from page 1.
  useEffect(() => {
    const next = input.trim();
    if (next === state.q) return;
    const timer = setTimeout(() => search(next), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [input, state.q]);

  return [input, setInput] as const;
}

/**
 * A page can be left with no rows, such as after deleting its last one, or from an old link.
 * Go to the last page that has rows. Replace the address, so Back doesn't lead here again.
 */
function useLeaveEmptyPage(data: Page<unknown> | undefined, setPage: TableControls['setPage']) {
  const goToPage = useEffectEvent((page: number) => setPage(page, { replace: true }));
  useEffect(() => {
    if (!data || data.items.length > 0 || data.total === 0 || data.page <= 1) return;
    goToPage(Math.ceil(data.total / data.page_size));
  }, [data]);
}

export function DataTable<T extends { id: number }>({
  columns,
  table: state,
  data,
  isLoading,
  isFetching = false,
  error,
  onRetry,
  noun,
  onAdd,
  addLabel,
  filters,
  filtered = false,
  onClearFilters,
  ...rowActions
}: Props<T>) {
  const [input, setInput] = useSearchText(state);
  useLeaveEmptyPage(data, state.setPage);

  if (error && isUnreachable(error)) {
    return <ServerUnreachable error={error} onRetry={() => onRetry?.()} retrying={isFetching} />;
  }

  const isEmpty = !isLoading && data !== undefined && data.total === 0;
  return (
    <div className="panel table-panel">
      <div className="table-toolbar">
        <SearchBox
          noun={noun}
          value={input}
          onChange={setInput}
          refreshing={isFetching && !isLoading}
        />
        {filters}
      </div>

      {isEmpty ? (
        <EmptyTable
          q={state.q}
          filtered={filtered}
          noun={noun}
          onClearSearch={() => setInput('')}
          onClearFilters={onClearFilters}
          onAdd={onAdd}
          addLabel={addLabel}
        />
      ) : (
        <RecordTable
          columns={columns}
          state={state}
          data={data}
          isLoading={isLoading}
          isFetching={isFetching}
          {...rowActions}
        />
      )}

      {data && data.total > 0 ? <TableFooter data={data} state={state} /> : null}
    </div>
  );
}

type SearchBoxProps = {
  noun: Noun;
  value: string;
  onChange: (value: string) => void;
  /** The rows on screen are being refreshed. */
  refreshing: boolean;
};

function SearchBox({ noun, value, onChange, refreshing }: SearchBoxProps) {
  return (
    <TextInput
      className="table-search"
      leftSection={<IconSearch size={16} stroke={1.75} />}
      rightSection={refreshing ? <Loader size={14} color="slate" /> : null}
      placeholder={`Search ${noun.plural}`}
      aria-label={`Search ${noun.plural}`}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onChange('');
      }}
    />
  );
}

type EmptyTableProps = {
  q: string;
  filtered: boolean;
  noun: Noun;
  onClearSearch: () => void;
  onClearFilters?: () => void;
  onAdd: () => void;
  addLabel: string;
};

function EmptyTable({
  q,
  filtered,
  noun,
  onClearSearch,
  onClearFilters,
  onAdd,
  addLabel,
}: EmptyTableProps) {
  if (q) {
    return (
      <EmptyMessage
        line={
          <>
            No {noun.plural} match “{q}”
          </>
        }
      >
        <Button variant="default" leftSection={<IconX size={16} />} onClick={onClearSearch}>
          Clear search
        </Button>
      </EmptyMessage>
    );
  }
  if (filtered) {
    return (
      <EmptyMessage line={<>No {noun.plural} match this filter</>}>
        <Button variant="default" onClick={onClearFilters}>
          Clear filter
        </Button>
      </EmptyMessage>
    );
  }
  return (
    <EmptyMessage line={<>No {noun.plural} yet</>}>
      <Button onClick={onAdd}>{addLabel}</Button>
    </EmptyMessage>
  );
}

function EmptyMessage({ line, children }: { line: ReactNode; children: ReactNode }) {
  return (
    <div className="table-empty">
      <p className="serif table-empty-line">{line}</p>
      {children}
    </div>
  );
}

type RecordTableProps<T extends { id: number }> = RowActions<T> & {
  columns: DataColumn<T>[];
  state: TableControls;
  data: Page<T> | undefined;
  isLoading: boolean;
  isFetching: boolean;
};

function RecordTable<T extends { id: number }>({
  columns,
  state,
  data,
  isLoading,
  isFetching,
  rowLabel,
  onRowClick,
  onEdit,
  onDelete,
}: RecordTableProps<T>) {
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

  return (
    <div className="table-scroll">
      <table className="data-table" aria-busy={isFetching || undefined}>
        <thead>
          {reactTable.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <HeaderCell key={header.id} column={byId.get(header.column.id)!} state={state} />
              ))}
              <th className="th-actions">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          ))}
        </thead>
        <tbody>
          {isLoading && !data ? (
            <LoadingRows columnCount={columns.length + 1} />
          ) : (
            reactTable.getRowModel().rows.map((row) => (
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
                {row.getAllCells().map((cell) => (
                  <td
                    key={cell.id}
                    style={{ textAlign: byId.get(cell.column.id)!.align ?? 'left' }}
                  >
                    <reactTable.FlexRender cell={cell} />
                  </td>
                ))}
                <ActionsCell
                  label={rowLabel(row.original)}
                  onEdit={() => onEdit(row.original)}
                  onDelete={() => onDelete(row.original)}
                />
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function HeaderCell<T>({ column, state }: { column: DataColumn<T>; state: TableControls }) {
  const style: CSSProperties = { width: column.width, textAlign: column.align ?? 'left' };
  const { sortKey } = column;
  if (!sortKey) return <th style={style}>{column.header}</th>;

  const active = sortKey === state.sort;
  return (
    <th aria-sort={active ? ARIA_SORT[state.order] : 'none'} style={style}>
      <button
        type="button"
        className={`th-sort${active ? ' is-active' : ''}`}
        onClick={() => state.setSort(sortKey)}
      >
        {column.header}
        {active ? <SortArrow order={state.order} /> : null}
      </button>
    </th>
  );
}

function SortArrow({ order }: { order: TableControls['order'] }) {
  return order === 'asc' ? (
    <IconArrowUp size={14} stroke={2.25} aria-label="A to Z" />
  ) : (
    <IconArrowDown size={14} stroke={2.25} aria-label="Z to A" />
  );
}

function LoadingRows({ columnCount }: { columnCount: number }) {
  return Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
    <tr key={index} className="row-loading" aria-hidden>
      <td colSpan={columnCount}>
        <span className="skeleton-bar" />
      </td>
    </tr>
  ));
}

type ActionsCellProps = { label: string; onEdit: () => void; onDelete: () => void };

function ActionsCell({ label, onEdit, onDelete }: ActionsCellProps) {
  return (
    <td className="td-actions" onClick={(event) => event.stopPropagation()}>
      <ActionIcon variant="subtle" color="slate" aria-label={`Edit ${label}`} onClick={onEdit}>
        <IconPencil size={16} stroke={1.75} />
      </ActionIcon>
      <ActionIcon variant="subtle" color="danger" aria-label={`Delete ${label}`} onClick={onDelete}>
        <IconTrash size={16} stroke={1.75} />
      </ActionIcon>
    </td>
  );
}

function TableFooter({ data, state }: { data: Page<unknown>; state: TableControls }) {
  // The line describes the rows on screen. While the next page loads, those are still the last page's rows.
  const first = (data.page - 1) * data.page_size + 1;
  const last = Math.min(data.page * data.page_size, data.total);
  const pages = Math.max(1, Math.ceil(data.total / state.size));
  return (
    <div className="table-footer">
      <span className="table-range" aria-live="polite">
        <span className="num">{first}</span>–<span className="num">{last}</span> of{' '}
        <span className="num">{data.total}</span>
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
              'aria-label':
                control === 'previous'
                  ? 'Previous page'
                  : control === 'next'
                    ? 'Next page'
                    : control,
            })}
            getItemProps={(page) => ({ 'aria-label': `Page ${page}` })}
          />
        ) : null}
      </div>
    </div>
  );
}
