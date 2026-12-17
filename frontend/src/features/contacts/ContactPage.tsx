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
import { contactDeleteMessage } from '../../lib/deleteMessage';
import { Timeline } from '../activities/Timeline';
import { DealForm } from '../deals/DealForm';
import { DealList } from '../deals/DealList';
import { getContact, useContact, useDeleteContact } from './api';
import { ContactForm } from './ContactForm';

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const [gone, setGone] = useState(false);
  const query = useContact(id, !gone);
  const remove = useDeleteContact();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  if (!Number.isInteger(id) || isNotFound(query.error)) {
    return <RecordMissing noun="contact" backTo="/contacts" backLabel="Back to contacts" />;
  }
  if (isUnreachable(query.error))
    return (
      <ServerUnreachable
        error={query.error}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  const contact = query.data;
  if (!contact) return <PageHeader title=" " sub="Loading…" />;
  const organization = contact.organization_id
    ? { id: contact.organization_id, name: contact.organization_name ?? '' }
    : null;

  return (
    <>
      <PageHeader
        title={
          <>
            {contact.name}
            <span className="title-badges">
              <StatusBadge value={contact.status} />
            </span>
          </>
        }
        sub={
          <span className="sub-links">
            {contact.job_title ? <span>{contact.job_title}</span> : null}
            {organization ? (
              <Link to={`/organizations/${organization.id}`}>{organization.name}</Link>
            ) : null}
          </span>
        }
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
            <Fact label="Status">
              <StatusBadge value={contact.status} />
            </Fact>
            <Fact label="Organization">
              {organization ? (
                <Link to={`/organizations/${organization.id}`}>{organization.name}</Link>
              ) : null}
            </Fact>
            <Fact label="Job title">{contact.job_title}</Fact>
            <Fact label="Email">
              {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null}
            </Fact>
            <Fact label="Phone">{contact.phone}</Fact>
          </dl>
          <AddedChanged record={contact} />
        </Section>
        <div className="record-main">
          <Section
            title="Deals"
            sub="Deals where this contact is the main contact"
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
            <DealList filter={{ contact_id: contact.id }} />
          </Section>
          <Timeline scope={{ kind: 'contact', contactId: contact.id }} />
        </div>
      </div>
      <ContactForm opened={editing} onClose={() => setEditing(false)} contact={contact} />
      <DealForm
        opened={addingDeal}
        onClose={() => setAddingDeal(false)}
        defaults={{ organization, contact: { id: contact.id, name: contact.name } }}
      />
      <ConfirmDelete
        opened={deleting}
        onClose={() => setDeleting(false)}
        title="Delete contact"
        messageKey={['contact', contact.id]}
        message={async () => {
          const fresh = await getContact(contact.id);
          return contactDeleteMessage(fresh.name, fresh.deal_count, fresh.logged_activity_count);
        }}
        onConfirm={async () => {
          setGone(true);
          try {
            await remove.mutateAsync(contact.id);
          } catch (error) {
            setGone(false);
            throw error;
          }
          navigate('/contacts');
        }}
      />
    </>
  );
}
