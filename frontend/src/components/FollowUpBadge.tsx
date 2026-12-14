import { daysFrom, followUpLabel } from '../lib/format';

type Props = {
  date: string;
  today: string;
  done?: boolean;
};

const STYLES = {
  overdue: { background: 'var(--raspberry-tint)', color: 'var(--raspberry-ink)' },
  soon: { background: 'var(--cerulean-tint)', color: 'var(--cerulean-ink)' },
  later: { background: 'var(--slate-tint)', color: 'var(--slate-ink)' },
  done: { background: 'var(--sea-green-tint)', color: 'var(--sea-green-ink)' },
};

/** Overdue in Raspberry, due soon in Cerulean, later in Slate, done in Sea Green. */
export function FollowUpBadge({ date, today, done = false }: Props) {
  if (done) {
    return (
      <span className="tag" style={STYLES.done}>
        Done
      </span>
    );
  }
  const days = daysFrom(today, date);
  const style = days < 0 ? STYLES.overdue : days <= 6 ? STYLES.soon : STYLES.later;
  return (
    <span className="tag" style={style}>
      {followUpLabel(date, today)}
    </span>
  );
}
