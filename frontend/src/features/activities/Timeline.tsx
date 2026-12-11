import { useState } from 'react';
import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { isUnreachable } from '../../api/client';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { Section } from '../../components/RecordLayout';
import { ServerUnreachable } from '../../components/ServerUnreachable';
import { activityDeleteMessage } from '../../lib/deleteMessage';
import { todayString } from '../../lib/format';
import { notifySaved } from '../../lib/notify';
import { ActivityForm, EditActivityDialog } from './ActivityForm';
import { useDeleteActivity, useTimeline, type Activity, type LoggedType, type TimelineScope } from './api';
import { TimelineEntry } from './TimelineEntry';
import './timeline.css';

export function Timeline({ scope }: { scope: TimelineScope }) {
  const query = useTimeline(scope);
  const remove = useDeleteActivity();
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const today = todayString();
  const entries = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  let body;
  if (query.isLoading) body = <p className="muted">Loading the timeline…</p>;
  else if (query.isError && entries.length === 0)
    body = isUnreachable(query.error) ? (
      <ServerUnreachable onRetry={() => query.refetch()} retrying={query.isFetching} />
    ) : (
      <p className="muted">The timeline couldn't be loaded.</p>
    );
  else if (entries.length === 0) body = <p className="serif empty-line">No activity yet</p>;
  else
    body = (
      <ol className="timeline" aria-label="Timeline">
        {entries.map((activity) => (
          <TimelineEntry key={activity.id} activity={activity} scope={scope} today={today} onEdit={setEditing} onDelete={setDeleting} />
        ))}
      </ol>
    );

  return (
    <Section
      title="Timeline"
      sub={total > 0 ? `${total} ${total === 1 ? 'entry' : 'entries'}, newest first` : undefined}
      action={
        <Button size="sm" leftSection={<IconPlus size={16} stroke={2} />} onClick={() => setLogging(true)} disabled={logging}>
          Log activity
        </Button>
      }
    >
      {logging ? <ActivityForm scope={scope} onClose={() => setLogging(false)} /> : null}
      {body}
      {query.hasNextPage ? (
        <div className="tl-more">
          <Button variant="default" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage}>
            Show more
          </Button>
        </div>
      ) : null}
      <EditActivityDialog activity={editing} onClose={() => setEditing(null)} />
      <ConfirmDelete
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete activity"
        message={deleting ? activityDeleteMessage(deleting.type as LoggedType) : ''}
        messageKey={['activity', deleting?.id]}
        onConfirm={async () => {
          await remove.mutateAsync(deleting!.id);
          notifySaved('Activity deleted');
        }}
      />
    </Section>
  );
}
