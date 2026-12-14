import type { Activity } from '../activities/api';
import type { Dashboard } from './api';

/** A note logged on Maya Chen, with no follow-up. */
export function activity(
  id: number,
  description: string,
  fields: Partial<Activity> = {},
): Activity {
  return {
    id,
    type: 'note',
    description,
    occurred_at: '2026-12-01T10:00:00Z',
    logged_on: 'contact',
    contact_id: 5,
    contact_name: 'Maya Chen',
    deal_id: null,
    deal_name: null,
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...fields,
  };
}

export function followUp(
  id: number,
  description: string,
  followUpDate: string,
  fields: Partial<Activity> = {},
): Activity {
  return activity(id, description, { follow_up_date: followUpDate, ...fields });
}

export const DASHBOARD: Dashboard = {
  today: '2026-12-11',
  kpis: {
    revenue_won_this_month: 125700,
    revenue_won_last_month: 116300,
    deals_won_this_month: 3,
    deals_won_last_month: 2,
    open_value: 2760200,
    open_count: 45,
    expected_revenue: 811405,
  },
  monthly: Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, '0')}-01`,
    revenue_won: 10000 * (index + 1),
    deals_won: index % 3,
  })),
  funnel: [
    { stage: 'new', value: 4321300, count: 75 },
    { stage: 'qualified', value: 3119500, count: 57 },
    { stage: 'proposal', value: 2158000, count: 40 },
    { stage: 'negotiation', value: 1484300, count: 29 },
    { stage: 'won', value: 988200, count: 20 },
  ],
  open_by_stage: [
    { stage: 'new', value: 976100, expected_revenue: 48805, count: 15 },
    { stage: 'qualified', value: 749700, expected_revenue: 149940, count: 13 },
    { stage: 'proposal', value: 545600, expected_revenue: 218240, count: 9 },
    { stage: 'negotiation', value: 488800, expected_revenue: 342160, count: 8 },
  ],
  follow_ups: {
    overdue: [
      followUp(1, 'Check in after the site visit', '2026-11-26', {
        deal_id: 31,
        deal_name: 'Telehealth pilot',
        logged_on: 'deal',
      }),
      followUp(2, 'Send the revised quote', '2026-12-10'),
    ],
    due_soon: [
      followUp(3, 'Book the kickoff meeting', '2026-12-11'),
      followUp(4, 'Send the training plan', '2026-12-14'),
    ],
  },
  recent_activity: [],
};
