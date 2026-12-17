import type { SearchResults } from './api';

/** Three empty groups, as an empty search or one with no matches returns. */
export const NO_MATCHES: SearchResults = {
  organizations: { items: [], total: 0 },
  contacts: { items: [], total: 0 },
  deals: { items: [], total: 0 },
};

/**
 * What a search for "acme" returns: one organization, five of seven contacts, and two deals,
 * one without an organization. Pass only the groups a test cares about.
 */
export function acmeResults(groups: Partial<SearchResults> = {}): SearchResults {
  return {
    organizations: {
      items: [{ id: 4, name: 'Acme Logistics', industry: 'Logistics' }],
      total: 1,
    },
    contacts: {
      items: [
        { id: 5, name: 'Acme Buyer', organization_name: 'Acme Logistics' },
        { id: 6, name: 'Dana Acmeson', organization_name: null },
        { id: 7, name: 'Eli Acme', organization_name: 'Acme Logistics' },
        { id: 8, name: 'Fay Acme', organization_name: 'Acme Logistics' },
        { id: 9, name: 'Gus Acme', organization_name: 'Acme Logistics' },
      ],
      total: 7,
    },
    deals: {
      items: [
        { id: 31, name: 'Acme renewal', organization_name: 'Acme Logistics', stage: 'proposal' },
        { id: 32, name: 'Acme pilot', organization_name: null, stage: 'won' },
      ],
      total: 2,
    },
    ...groups,
  };
}
