import type { OrganizationDetail } from './api';

const CREATED_AT = '2026-11-02T09:00:00Z';
const ALEX = { id: 'alex', name: 'Alex Rivera' };

/**
 * An organization as the API returns it, added by Alex Rivera.
 * Pass only the fields a test cares about.
 */
export function organization(fields: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return {
    id: 7,
    name: 'Northwind Logistics',
    website: 'northwind.test',
    industry: 'Logistics',
    notes: null,
    contact_count: 0,
    deal_count: 0,
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
    created_by: ALEX,
    updated_by: ALEX,
    ...fields,
  };
}
