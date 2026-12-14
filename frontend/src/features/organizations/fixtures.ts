import type { Organization } from './api';

const CREATED_AT = '2026-11-02T09:00:00Z';

/** An organization as the API returns it. Pass only the fields a test cares about. */
export function organization(fields: Partial<Organization> = {}): Organization {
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
    ...fields,
  };
}
