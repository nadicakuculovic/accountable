import { useState } from 'react';
import { Link } from 'react-router';
import { ActionIcon, Checkbox, Menu } from '@mantine/core';
import { IconDots, IconPencil, IconTrash } from '@tabler/icons-react';
import { AddedChanged } from '../../components/AddedChanged';
import { FollowUpBadge } from '../../components/FollowUpBadge';
import { dateTime } from '../../lib/format';
import { notifyFailure } from '../../lib/notify';
import { ActivityIcon, activityTypeName } from './ActivityIcon';
import { useUpdateActivity, type Activity, type TimelineActivity, type TimelineScope } from './api';

/** The record on the other side: the deal on a contact's timeline, the contact on a deal's. */
function otherRecord(activity: Activity, scope: TimelineScope) {
  if (scope.kind === 'contact') {
    return activity.deal_id
      ? { to: `/deals/${activity.deal_id}`, name: activity.deal_name ?? 'Deal' }
      : null;
  }
  return activity.contact_id
    ? { to: `/contacts/${activity.contact_id}`, name: activity.contact_name ?? 'Contact' }
    : null;
}

type Props = {
  activity: TimelineActivity;
  scope: TimelineScope;
  today: string;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
};

export function TimelineEntry({ activity, scope, today, onEdit, onDelete }: Props) {
  const update = useUpdateActivity();
  // Set during the click, so the checkbox shows the new state at once. It's cleared
  // once the save and the refetch are done, or the save fails.
  const [saving, setSaving] = useState<boolean | null>(null);
  const name = activityTypeName(activity);
  const other = otherRecord(activity, scope);
  const done = saving ?? activity.done;

  const setDone = (value: boolean) => {
    setSaving(value);
    update.mutate(
      { id: activity.id, body: { done: value } },
      { onError: (error) => notifyFailure(error), onSettled: () => setSaving(null) },
    );
  };

  return (
    <li className="tl-entry">
      <ActivityIcon activity={activity} size={34} />
      <div className="tl-body">
        <p className="tl-desc">{activity.description}</p>
        <div className="tl-meta">
          <time dateTime={activity.occurred_at}>{dateTime(activity.occurred_at)}</time>
          {other ? (
            <Link to={other.to} className="tl-link">
              {other.name}
            </Link>
          ) : null}
        </div>
        <AddedChanged record={activity} variant="timeline" />
        {activity.follow_up_date ? (
          <div className="tl-follow">
            <span className="tl-follow-label">Follow-up</span>
            <FollowUpBadge date={activity.follow_up_date} today={today} done={done} />
            <Checkbox
              size="xs"
              label="Done"
              checked={done}
              disabled={saving !== null}
              onChange={(event) => setDone(event.currentTarget.checked)}
            />
          </div>
        ) : null}
      </div>
      {activity.type === 'stage_change' ? null : (
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <ActionIcon variant="subtle" color="slate" aria-label={`${name} options`}>
              <IconDots size={18} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconPencil size={15} />} onClick={() => onEdit(activity)}>
              Edit
            </Menu.Item>
            <Menu.Item
              leftSection={<IconTrash size={15} />}
              color="danger"
              c="var(--delete-ink)"
              onClick={() => onDelete(activity)}
            >
              Delete
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      )}
    </li>
  );
}
