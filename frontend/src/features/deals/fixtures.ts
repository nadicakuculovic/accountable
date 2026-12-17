import type { DealChanged, DealDetail } from './api';

const CREATED_AT = '2026-11-02T09:00:00Z';
const ALEX = { id: 'alex', name: 'Alex Rivera' };

/** A deal as the API returns it, added by Alex Rivera. Pass only the fields a test cares about. */
export function deal(fields: Partial<DealDetail> = {}): DealDetail {
  return {
    id: 31,
    name: 'Fleet telematics rollout',
    organization_id: 7,
    organization_name: 'Northwind Logistics',
    contact_id: 5,
    contact_name: 'Maya Chen',
    stage: 'proposal',
    value: 54000,
    probability: 40,
    expected_revenue: 21600,
    close_date: '2027-01-09',
    is_late: false,
    position: 0,
    furthest_stage: 'proposal',
    logged_activity_count: 0,
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
    created_by: ALEX,
    updated_by: ALEX,
    ...fields,
  };
}

/** What a save returns: the deal, and the main contact if the save made them a customer. */
export function dealChanged(
  fields: Partial<DealDetail> = {},
  newCustomer: DealChanged['new_customer'] = null,
): DealChanged {
  return { ...deal(fields), new_customer: newCustomer };
}
