import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '@mantine/core';
import { IconPencil, IconTrash } from '@tabler/icons-react';
import { isNotFound, isUnreachable } from '../../api/client';
import { AddedChanged } from '../../components/AddedChanged';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { LateBadge } from '../../components/LateBadge';
import { PageHeader } from '../../components/PageHeader';
import { RecordMissing } from '../../components/RecordMissing';
import { Fact, Section } from '../../components/RecordLayout';
import { ServerUnreachable } from '../../components/ServerUnreachable';
import { StageBadge } from '../../components/StageBadge';
import { dealDeleteMessage } from '../../lib/deleteMessage';
import { money, percent } from '../../lib/format';
import { Timeline } from '../activities/Timeline';
import { getDeal, useDeal, useDeleteDeal } from './api';
import { DealForm } from './DealForm';
import { CloseDate } from './DealsPage';
import { StageControl } from './StageControl';

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const [gone, setGone] = useState(false);
  const query = useDeal(id, !gone);
  const remove = useDeleteDeal();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!Number.isInteger(id) || isNotFound(query.error)) {
    return <RecordMissing noun="deal" backTo="/deals" backLabel="Back to deals" />;
  }
  if (isUnreachable(query.error))
    return (
      <ServerUnreachable
        error={query.error}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  const deal = query.data;
  if (!deal) return <PageHeader title=" " sub="Loading…" />;

  return (
    <>
      <PageHeader
        title={
          <>
            {deal.name}
            <span className="title-badges">
              <StageBadge value={deal.stage} />
              {deal.is_late ? <LateBadge /> : null}
            </span>
          </>
        }
        sub={
          <span className="sub-links">
            {deal.organization_id ? (
              <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
            ) : null}
            {deal.contact_id ? (
              <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>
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
      <Section title="Stage" sub="Click a stage to move the deal there.">
        <StageControl deal={deal} />
      </Section>
      <div className="record-grid" style={{ marginTop: 16 }}>
        <Section title="Details">
          <dl className="facts">
            <Fact label="Organization">
              {deal.organization_id ? (
                <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
              ) : null}
            </Fact>
            <Fact label="Main contact">
              {deal.contact_id ? (
                <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>
              ) : null}
            </Fact>
            <Fact label="Stage">
              <StageBadge value={deal.stage} />
            </Fact>
            <Fact label="Value">
              <span className="num">{money(deal.value)}</span>
            </Fact>
            <Fact label="Probability of close">
              <span className="num">{percent(deal.probability)}</span>
            </Fact>
            <Fact label="Expected revenue">
              <span className="num">{money(deal.expected_revenue)}</span>
            </Fact>
            <Fact label="Close date">{deal.close_date ? <CloseDate deal={deal} /> : null}</Fact>
          </dl>
          <AddedChanged record={deal} />
        </Section>
        <div className="record-main">
          <Timeline
            scope={{
              kind: 'deal',
              dealId: deal.id,
              mainContact: deal.contact_id
                ? { id: deal.contact_id, name: deal.contact_name ?? '' }
                : null,
            }}
          />
        </div>
      </div>
      <DealForm opened={editing} onClose={() => setEditing(false)} deal={deal} />
      <ConfirmDelete
        opened={deleting}
        onClose={() => setDeleting(false)}
        title="Delete deal"
        messageKey={['deal', deal.id]}
        message={async () => {
          const fresh = await getDeal(deal.id);
          return dealDeleteMessage(fresh.name, fresh.logged_activity_count);
        }}
        onConfirm={async () => {
          setGone(true);
          try {
            await remove.mutateAsync(deal.id);
          } catch (error) {
            setGone(false);
            throw error;
          }
          navigate('/deals');
        }}
      />
    </>
  );
}
