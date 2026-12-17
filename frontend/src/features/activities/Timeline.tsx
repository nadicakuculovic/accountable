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
import {
  useDeleteActivity,
  useTimeline,
  type Activity,
  type LoggedType,
  type TimelineScope,
} from './api';
import { TimelineEntry } from './TimelineEntry';
import './timeline.css';

type TimelineQuery = ReturnType<typeof useTimeline>;

export function Timeline({ scope }: { scope: TimelineScope }) {
  const query = useTimeline(scope);
  const remove = useDeleteActivity();
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const total = query.data?.pages[0]?.total ?? 0;

  return (
    <Section
      title="Timeline"
      sub={total > 0 ? `${total} ${total === 1 ? 'entry' : 'entries'}, newest first` : undefined}
      action={
        <Button
          size="sm"
          leftSection={<IconPlus size={16} stroke={2} />}
          onClick={() => setLogging(true)}
          disabled={logging}
        >
          Log activity
        </Button>
      }
    >
      {logging ? <ActivityForm scope={scope} onClose={() => setLogging(false)} /> : null}
      <TimelineBody query={query} scope={scope} onEdit={setEditing} onDelete={setDeleting} />
      {query.hasNextPage ? (
        <div className="tl-more">
          <Button
            variant="default"
            onClick={() => query.fetchNextPage()}
            loading={query.isFetchingNextPage}
          >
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

type BodyProps = {
  query: TimelineQuery;
  scope: TimelineScope;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
};

/** The entries, or why there are none to show. */
function TimelineBody({ query, scope, onEdit, onDelete }: BodyProps) {
  const entries = query.data?.pages.flatMap((page) => page.items) ?? [];
  if (query.isLoading) return <p className="muted">Loading the timeline…</p>;
  if (query.isError && entries.length === 0) return <TimelineError query={query} />;
  if (entries.length === 0) return <p className="serif empty-line">No activity yet</p>;

  const today = todayString();
  return (
    <ol className="timeline" aria-label="Timeline">
      {entries.map((activity) => (
        <TimelineEntry
          key={activity.id}
          activity={activity}
          scope={scope}
          today={today}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </ol>
  );
}

function TimelineError({ query }: { query: TimelineQuery }) {
  if (isUnreachable(query.error)) {
    return (
      <ServerUnreachable
        error={query.error}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  return <p className="muted">The timeline couldn't be loaded.</p>;
}
