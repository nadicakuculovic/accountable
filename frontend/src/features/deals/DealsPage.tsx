import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable, type DataColumn } from '../../components/DataTable';
import { LateBadge } from '../../components/LateBadge';
import { PageHeader } from '../../components/PageHeader';
import { StageBadge } from '../../components/StageBadge';
import { useTableState } from '../../components/useTableState';
import { dealDeleteMessage } from '../../lib/deleteMessage';
import { date, money, percent } from '../../lib/format';
import { getDeal, useDeals, useDeleteDeal, type Deal } from './api';
import { DealForm } from './DealForm';

export function CloseDate({ deal }: { deal: Pick<Deal, 'close_date' | 'is_late'> }) {
  if (!deal.close_date) return null;
  return deal.is_late ? (
    <span className="close-late">
      <span className="cell-late">{date(deal.close_date)}</span>
      <LateBadge />
    </span>
  ) : (
    <span>{date(deal.close_date)}</span>
  );
}

export function DealsPage() {
  const navigate = useNavigate();
  const table = useTableState({ sort: 'name' });
  const query = useDeals(table.params);
  const remove = useDeleteDeal();
  const [editing, setEditing] = useState<Deal | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const columns: DataColumn<Deal>[] = useMemo(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortKey: 'name',
        cell: (d) => <Link to={`/deals/${d.id}`}>{d.name}</Link>,
      },
      {
        id: 'organization',
        header: 'Organization',
        sortKey: 'organization',
        cell: (d) =>
          d.organization_id ? (
            <Link className="cell-link" to={`/organizations/${d.organization_id}`}>
              {d.organization_name}
            </Link>
          ) : null,
      },
      {
        id: 'contact',
        header: 'Main contact',
        sortKey: 'contact',
        cell: (d) =>
          d.contact_id ? (
            <Link className="cell-link" to={`/contacts/${d.contact_id}`}>
              {d.contact_name}
            </Link>
          ) : null,
      },
      {
        id: 'stage',
        header: 'Stage',
        sortKey: 'stage',
        cell: (d) => <StageBadge value={d.stage} />,
      },
      {
        id: 'value',
        header: 'Value',
        sortKey: 'value',
        align: 'right',
        cell: (d) => <span className="num">{money(d.value)}</span>,
      },
      {
        id: 'probability',
        header: 'Probability',
        sortKey: 'probability',
        align: 'right',
        cell: (d) => <span className="num">{percent(d.probability)}</span>,
      },
      {
        id: 'expected',
        header: 'Expected revenue',
        sortKey: 'expected_revenue',
        align: 'right',
        cell: (d) => <span className="num">{money(d.expected_revenue)}</span>,
      },
      {
        id: 'close_date',
        header: 'Close date',
        sortKey: 'close_date',
        cell: (d) => <CloseDate deal={d} />,
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Deals"
        sub="Every deal, open and closed."
        actions={
          <Button leftSection={<IconPlus size={16} stroke={2} />} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      <DataTable
        columns={columns}
        table={table}
        data={query.data}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        noun={{ singular: 'deal', plural: 'deals' }}
        rowLabel={(d) => d.name}
        onRowClick={(d) => navigate(`/deals/${d.id}`)}
        onEdit={setEditing}
        onDelete={setDeleting}
        onAdd={() => setAdding(true)}
        addLabel="Add deal"
      />
      <DealForm opened={adding} onClose={() => setAdding(false)} />
      <DealForm opened={editing !== null} onClose={() => setEditing(null)} deal={editing} />
      <ConfirmDelete
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete deal"
        messageKey={['deal', deleting?.id]}
        message={async () => {
          const deal = await getDeal(deleting!.id);
          return dealDeleteMessage(deal.name, deal.logged_activity_count);
        }}
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </>
  );
}
