import { IconArrowRight, IconFileText, IconMail, IconPhone } from '@tabler/icons-react';
import { stage as stageInfo } from '../../lib/stages';
import type { Activity } from './api';

const LOGGED = {
  note: { name: 'Note', Icon: IconFileText },
  call: { name: 'Call', Icon: IconPhone },
  email: { name: 'Email', Icon: IconMail },
};

export function activityTypeName(activity: Pick<Activity, 'type'>): string {
  return activity.type === 'stage_change' ? 'Stage change' : LOGGED[activity.type].name;
}

/** Notes, calls and emails on a neutral tint; stage changes on the new stage's tint. */
export function ActivityIcon({
  activity,
  size = 32,
}: {
  activity: Pick<Activity, 'type' | 'to_stage'>;
  size?: number;
}) {
  const isStage = activity.type === 'stage_change';
  const Icon = isStage ? IconArrowRight : LOGGED[activity.type as keyof typeof LOGGED].Icon;
  const to = isStage ? stageInfo(activity.to_stage ?? 'new') : null;
  return (
    <span
      className="activity-icon"
      style={{
        width: size,
        height: size,
        background: to ? to.tint : 'var(--slate-tint)',
        color: to ? to.shade : 'var(--midnight)',
      }}
      title={activityTypeName(activity)}
    >
      <Icon size={Math.round(size / 2)} stroke={1.75} aria-hidden />
      <span className="visually-hidden">{activityTypeName(activity)}</span>
    </span>
  );
}
