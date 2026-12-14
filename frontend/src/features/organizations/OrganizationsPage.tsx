import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable, type DataColumn } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { useTableState } from '../../components/useTableState';
import { organizationDeleteMessage } from '../../lib/deleteMessage';
import { websiteHref } from '../../lib/format';
import { getOrganization, useDeleteOrganization, useOrganizations, type Organization } from './api';
import { OrganizationForm } from './OrganizationForm';

export function OrganizationsPage() {
  const navigate = useNavigate();
  const table = useTableState({ sort: 'name' });
  const query = useOrganizations(table.params);
  const remove = useDeleteOrganization();
  const [editing, setEditing] = useState<Organization | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  const columns: DataColumn<Organization>[] = useMemo(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortKey: 'name',
        cell: (org) => <Link to={`/organizations/${org.id}`}>{org.name}</Link>,
      },
      { id: 'industry', header: 'Industry', sortKey: 'industry', cell: (org) => org.industry },
      {
        id: 'website',
        header: 'Website',
        sortKey: 'website',
        cell: (org) =>
          org.website ? (
            <a href={websiteHref(org.website)} target="_blank" rel="noreferrer">
              {org.website}
            </a>
          ) : null,
      },
      {
        id: 'contacts',
        header: 'Contacts',
        sortKey: 'contact_count',
        align: 'right',
        cell: (org) => <span className="num">{org.contact_count}</span>,
      },
      {
        id: 'deals',
        header: 'Deals',
        sortKey: 'deal_count',
        align: 'right',
        cell: (org) => <span className="num">{org.deal_count}</span>,
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Organizations"
        sub="The companies you do business with."
        actions={
          <Button leftSection={<IconPlus size={16} stroke={2} />} onClick={() => setAdding(true)}>
            Add organization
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
        noun={{ singular: 'organization', plural: 'organizations' }}
        rowLabel={(org) => org.name}
        onRowClick={(org) => navigate(`/organizations/${org.id}`)}
        onEdit={setEditing}
        onDelete={setDeleting}
        onAdd={() => setAdding(true)}
        addLabel="Add organization"
      />
      <OrganizationForm opened={adding} onClose={() => setAdding(false)} />
      <OrganizationForm
        opened={editing !== null}
        onClose={() => setEditing(null)}
        organization={editing}
      />
      <ConfirmDelete
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete organization"
        messageKey={['organization', deleting?.id]}
        message={async () => {
          const org = await getOrganization(deleting!.id);
          return organizationDeleteMessage(org.name, org.contact_count, org.deal_count);
        }}
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </>
  );
}
