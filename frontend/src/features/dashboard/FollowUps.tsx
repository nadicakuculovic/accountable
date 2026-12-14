import { useState } from 'react';
import { Link } from 'react-router';
import { Checkbox } from '@mantine/core';
import { FollowUpBadge } from '../../components/FollowUpBadge';
import { date } from '../../lib/format';
import { notifyFailure } from '../../lib/notify';
import { useUpdateActivity, type Activity } from '../activities/api';

function FollowUp({ activity, today }: { activity: Activity; today: string }) {
  const update = useUpdateActivity();
  const [checked, setChecked] = useState(false);
  const link = activity.deal_id
    ? { to: `/deals/${activity.deal_id}`, name: activity.deal_name }
    : { to: `/contacts/${activity.contact_id}`, name: activity.contact_name };

  const markDone = () => {
    setChecked(true);
    update.mutate(
      { id: activity.id, body: { done: true } },
      {
        onError: (error) => {
          setChecked(false);
          notifyFailure(error);
        },
      },
    );
  };

  return (
    <li className="fu">
      <Checkbox
        aria-label={`Mark done: ${activity.description}`}
        title="Mark done"
        checked={checked}
        disabled={checked}
        onChange={markDone}
      />
      <div className="fu-main">
        <p className="fu-text">{activity.description}</p>
        {link.name ? (
          <Link to={link.to} className="fu-rec">
            {link.name}
          </Link>
        ) : null}
      </div>
      <div className="fu-when">
        <FollowUpBadge date={activity.follow_up_date!} today={today} />
        <span>{date(activity.follow_up_date)}</span>
      </div>
    </li>
  );
}

function Group({ title, items, today }: { title: string; items: Activity[]; today: string }) {
  return (
    <section className="fu-group" aria-label={title}>
      <h3 className="fu-title">
        {title}
        <span className="fu-count">{items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="muted fu-none">Nothing {title === 'Overdue' ? 'overdue' : 'due soon'}</p>
      ) : (
        <ul className="fu-list">
          {items.map((activity) => (
            <FollowUp key={activity.id} activity={activity} today={today} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Overdue, oldest first, and due in the next 7 days, soonest first. */
export function FollowUps({
  overdue,
  dueSoon,
  today,
}: {
  overdue: Activity[];
  dueSoon: Activity[];
  today: string;
}) {
  return (
    <>
      <Group title="Overdue" items={overdue} today={today} />
      <Group title="Due soon" items={dueSoon} today={today} />
    </>
  );
}
