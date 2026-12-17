import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '@mantine/core';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { isNotFound, isUnreachable } from '../../api/client';
import { AddedChanged } from '../../components/AddedChanged';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { RecordMissing } from '../../components/RecordMissing';
import { Fact, Section } from '../../components/RecordLayout';
import { ServerUnreachable } from '../../components/ServerUnreachable';
import { StatusBadge } from '../../components/StatusBadge';
import { organizationDeleteMessage } from '../../lib/deleteMessage';
import { websiteHref } from '../../lib/format';
import { ContactForm } from '../contacts/ContactForm';
import { useContacts } from '../contacts/api';
import { DealForm } from '../deals/DealForm';
import { DealList } from '../deals/DealList';
import { getOrganization, useDeleteOrganization, useOrganization } from './api';
import { OrganizationForm } from './OrganizationForm';

function OrganizationContacts({ organizationId }: { organizationId: number }) {
  const query = useContacts({ organization_id: organizationId, sort: 'name', page_size: 100 });
  const contacts = query.data?.items ?? [];
  if (query.isLoading) return <p className="muted">Loading contacts…</p>;
  if (contacts.length === 0) return <p className="serif empty-line">No contacts yet</p>;
  const total = query.data?.total ?? contacts.length;
  return (
    <table className="mini-table">
      {total > contacts.length ? (
        <caption className="muted">
          Showing {contacts.length} of {total}
        </caption>
      ) : null}
      <thead>
        <tr>
          <th>Name</th>
          <th>Job title</th>
          <th>Email</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {contacts.map((contact) => (
          <tr key={contact.id}>
            <td>
              <Link to={`/contacts/${contact.id}`} className="strong-link">
                {contact.name}
              </Link>
            </td>
            <td>{contact.job_title}</td>
            <td>{contact.email}</td>
            <td>
              <StatusBadge value={contact.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const [gone, setGone] = useState(false);
  const query = useOrganization(id, !gone);
  const remove = useDeleteOrganization();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  if (!Number.isInteger(id) || isNotFound(query.error)) {
    return (
      <RecordMissing
        noun="organization"
        backTo="/organizations"
        backLabel="Back to organizations"
      />
    );
  }
  if (isUnreachable(query.error))
    return (
      <ServerUnreachable
        error={query.error}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  const org = query.data;
  if (!org) return <PageHeader title=" " sub="Loading…" />;
  const ref = { id: org.id, name: org.name };

  return (
    <>
      <PageHeader
        title={org.name}
        sub={org.industry ?? 'Organization'}
        actions={
          <>
            <Button
              variant="default"
              leftSection={<IconPencil size={16} />}
              onClick={() => setEditing(true)}
            >
              Edit
            </Button>
            <Button
              color="danger"
              leftSection={<IconTrash size={16} />}
              onClick={() => setDeleting(true)}
            >
              Delete
            </Button>
          </>
        }
      />
      <div className="record-grid">
        <Section title="Details">
          <dl className="facts">
            <Fact label="Industry">{org.industry}</Fact>
            <Fact label="Website">
              {org.website ? (
                <a href={websiteHref(org.website)} target="_blank" rel="noreferrer">
                  {org.website}
                </a>
              ) : null}
            </Fact>
            <Fact label="Notes">
              {org.notes ? <span className="notes">{org.notes}</span> : null}
            </Fact>
          </dl>
          <AddedChanged record={org} />
        </Section>
        <div className="record-main">
          <Section
            title="Contacts"
            sub={`${org.contact_count} ${org.contact_count === 1 ? 'contact' : 'contacts'}`}
            action={
              <Button
                size="sm"
                leftSection={<IconPlus size={16} stroke={2} />}
                onClick={() => setAddingContact(true)}
              >
                Add contact
              </Button>
            }
          >
            <OrganizationContacts organizationId={org.id} />
          </Section>
          <Section
            title="Deals"
            sub={`${org.deal_count} ${org.deal_count === 1 ? 'deal' : 'deals'}`}
            action={
              <Button
                size="sm"
                leftSection={<IconPlus size={16} stroke={2} />}
                onClick={() => setAddingDeal(true)}
              >
                Add deal
              </Button>
            }
          >
            <DealList filter={{ organization_id: org.id }} />
          </Section>
        </div>
      </div>
      <OrganizationForm opened={editing} onClose={() => setEditing(false)} organization={org} />
      <ContactForm
        opened={addingContact}
        onClose={() => setAddingContact(false)}
        organization={ref}
      />
      <DealForm
        opened={addingDeal}
        onClose={() => setAddingDeal(false)}
        defaults={{ organization: ref }}
      />
      <ConfirmDelete
        opened={deleting}
        onClose={() => setDeleting(false)}
        title="Delete organization"
        messageKey={['organization', org.id]}
        message={async () => {
          const fresh = await getOrganization(org.id);
          return organizationDeleteMessage(fresh.name, fresh.contact_count, fresh.deal_count);
        }}
        onConfirm={async () => {
          setGone(true);
          try {
            await remove.mutateAsync(org.id);
          } catch (error) {
            setGone(false);
            throw error;
          }
          navigate('/organizations');
        }}
      />
    </>
  );
}
