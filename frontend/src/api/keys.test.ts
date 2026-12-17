import { describe, expect, it } from 'vitest';
import { QueryClient, type QueryKey } from '@tanstack/react-query';
import { keys, refresh, refreshes } from './keys';

const DEAL_ID = 31;
const CONTACT_ID = 5;
const ORGANIZATION_ID = 4;

describe('query keys', () => {
  it('start with their area, so refreshing an area reaches all its queries', () => {
    const byArea: Record<string, readonly QueryKey[]> = {
      organizations: [
        keys.organizations.all,
        keys.organizations.list({ page: 2 }),
        keys.organizations.detail(ORGANIZATION_ID),
        keys.organizations.industries,
        keys.organizations.search('north'),
      ],
      contacts: [
        keys.contacts.all,
        keys.contacts.list({ status: 'lead' }),
        keys.contacts.detail(CONTACT_ID),
        keys.contacts.search('maya', ORGANIZATION_ID),
      ],
      deals: [keys.deals.all, keys.deals.list({ sort: 'name' }), keys.deals.detail(DEAL_ID)],
      activities: [keys.activities.all, keys.activities.timeline({ dealId: DEAL_ID })],
      pipeline: [keys.pipeline],
      dashboard: [keys.dashboard],
      auth: [keys.authConfig, keys.me],
      search: [keys.search('acme')],
    };
    for (const [area, areaKeys] of Object.entries(byArea)) {
      for (const key of areaKeys) expect(key[0]).toBe(area);
    }
  });

  it('key a contact search by its organization, with no organization as null', () => {
    expect(keys.contacts.search('maya')).toEqual(['contacts', 'search', 'maya', null]);
    expect(keys.contacts.search('maya', ORGANIZATION_ID)).toEqual([
      'contacts',
      'search',
      'maya',
      ORGANIZATION_ID,
    ]);
  });
});

describe('refresh', () => {
  it('refreshes the search in the top bar after every change to a record, and not after an activity', () => {
    const { activitySaved, activityDeleted, ...recordChanges } = refreshes;
    for (const [change, areas] of Object.entries(recordChanges)) {
      expect(areas, change).toContain('search');
    }
    expect([...activitySaved, ...activityDeleted]).not.toContain('search');
  });

  it('refreshes the deals list, the deal, its timelines, the pipeline and the dashboard after a move', async () => {
    const queryClient = new QueryClient();
    const affected = [
      keys.deals.list({ page: 1 }),
      keys.deals.detail(DEAL_ID),
      keys.activities.timeline({ dealId: DEAL_ID }),
      keys.activities.timeline({ contactId: CONTACT_ID }),
      keys.pipeline,
      keys.dashboard,
      // The main contact can become a customer.
      keys.contacts.detail(CONTACT_ID),
    ];
    const untouched = [keys.organizations.detail(ORGANIZATION_ID)];
    for (const key of [...affected, ...untouched]) queryClient.setQueryData(key, { cached: true });

    await refresh(queryClient, refreshes.dealMoved);

    const isStale = (key: QueryKey) => queryClient.getQueryState(key)?.isInvalidated;
    expect(affected.filter((key) => !isStale(key))).toEqual([]);
    expect(untouched.filter(isStale)).toEqual([]);
  });
});
