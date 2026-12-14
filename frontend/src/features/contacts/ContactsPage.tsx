import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button, SegmentedControl } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable, type DataColumn } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { useTableState } from '../../components/useTableState';
import { contactDeleteMessage } from '../../lib/deleteMessage';
import { STATUSES } from '../../lib/stages';
import { getContact, useContacts, useDeleteContact, type Contact } from './api';
import { ContactForm } from './ContactForm';

export function ContactsPage() {
  const navigate = useNavigate();
  const table = useTableState({ sort: 'name' });
  const query = useContacts(table.params);
  const remove = useDeleteContact();
  const [editing, setEditing] = useState<Contact | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const columns: DataColumn<Contact>[] = useMemo(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortKey: 'name',
        cell: (c) => <Link to={`/contacts/${c.id}`}>{c.name}</Link>,
      },
      {
        id: 'organization',
        header: 'Organization',
        sortKey: 'organization',
        cell: (c) =>
          c.organization_id ? (
            <Link className="cell-link" to={`/organizations/${c.organization_id}`}>
              {c.organization_name}
            </Link>
          ) : null,
      },
      { id: 'job_title', header: 'Job title', sortKey: 'job_title', cell: (c) => c.job_title },
      { id: 'email', header: 'Email', sortKey: 'email', cell: (c) => c.email },
      { id: 'phone', header: 'Phone', sortKey: 'phone', cell: (c) => c.phone },
      {
        id: 'status',
        header: 'Status',
        sortKey: 'status',
        cell: (c) => <StatusBadge value={c.status} />,
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Contacts"
        sub="The people you deal with, from leads to customers."
        actions={
          <Button leftSection={<IconPlus size={16} stroke={2} />} onClick={() => setAdding(true)}>
            Add contact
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
        noun={{ singular: 'contact', plural: 'contacts' }}
        rowLabel={(c) => c.name}
        onRowClick={(c) => navigate(`/contacts/${c.id}`)}
        onEdit={setEditing}
        onDelete={setDeleting}
        onAdd={() => setAdding(true)}
        addLabel="Add contact"
        filtered={table.status !== ''}
        onClearFilters={() => table.setStatus('')}
        filters={
          <SegmentedControl
            aria-label="Status"
            radius={10}
            value={table.status || 'all'}
            onChange={(value) => table.setStatus(value === 'all' ? '' : value)}
            data={[
              { value: 'all', label: 'All' },
              ...STATUSES.map((s) => ({ value: s.key, label: s.name })),
            ]}
          />
        }
      />
      <ContactForm opened={adding} onClose={() => setAdding(false)} />
      <ContactForm opened={editing !== null} onClose={() => setEditing(null)} contact={editing} />
      <ConfirmDelete
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete contact"
        messageKey={['contact', deleting?.id]}
        message={async () => {
          const contact = await getContact(deleting!.id);
          return contactDeleteMessage(
            contact.name,
            contact.deal_count,
            contact.logged_activity_count,
          );
        }}
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </>
  );
}
