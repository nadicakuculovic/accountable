import { Link } from 'react-router';
import { dateTime } from '../../lib/format';
import { ActivityIcon } from '../activities/ActivityIcon';
import type { Activity } from '../activities/api';

/** Stage changes and activity logged on a deal link to the deal; the rest to the contact. */
function linkFor(activity: Activity) {
  const toDeal =
    activity.deal_id &&
    (activity.type === 'stage_change' || activity.logged_on === 'deal' || !activity.contact_id);
  if (toDeal) return { to: `/deals/${activity.deal_id}`, name: activity.deal_name };
  if (activity.contact_id)
    return { to: `/contacts/${activity.contact_id}`, name: activity.contact_name };
  return null;
}

export function RecentActivity({ items }: { items: Activity[] }) {
  if (items.length === 0) return <p className="serif empty-line">No activity yet</p>;
  return (
    <ol className="acts" aria-label="Recent activity">
      {items.map((activity) => {
        const link = linkFor(activity);
        return (
          <li key={activity.id} className="act">
            <ActivityIcon activity={activity} />
            <div className="act-body">
              <p className="act-text">{activity.description}</p>
              <div className="act-meta">
                {link?.name ? <Link to={link.to}>{link.name}</Link> : null}
                <time dateTime={activity.occurred_at}>{dateTime(activity.occurred_at)}</time>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
