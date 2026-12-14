import type { ContactDetail } from './api';

const CREATED_AT = '2026-11-02T09:00:00Z';

/** A contact as the API returns it. Pass only the fields a test cares about. */
export function contact(fields: Partial<ContactDetail> = {}): ContactDetail {
  return {
    id: 5,
    name: 'Maya Chen',
    email: 'maya@northwind.test',
    phone: '555-0142',
    job_title: 'Operations lead',
    organization_id: 7,
    organization_name: 'Northwind Logistics',
    status: 'lead',
    deal_count: 0,
    logged_activity_count: 0,
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
    ...fields,
  };
}
