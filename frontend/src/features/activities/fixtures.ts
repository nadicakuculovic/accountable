import type { Activity } from './api';

/** A note on deal 31, linked to its main contact Maya Chen. Pass the fields a test cares about. */
export function activity(fields: Partial<Activity>): Activity {
  return {
    id: 1,
    type: 'note',
    description: 'A note',
    occurred_at: '2026-12-10T09:00:00Z',
    logged_on: 'deal',
    contact_id: 5,
    contact_name: 'Maya Chen',
    deal_id: 31,
    deal_name: 'Fleet telematics rollout',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: '2026-12-10T09:00:00Z',
    updated_at: '2026-12-10T09:00:00Z',
    ...fields,
  };
}
