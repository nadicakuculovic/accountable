import type { QueryClient } from '@tanstack/react-query';

/** Query keys for every feature. Each key starts with its area, so a whole area can be refreshed at once. */
export const keys = {
  organizations: {
    all: ['organizations'] as const,
    list: (params: object) => ['organizations', 'list', params] as const,
    detail: (id: number) => ['organizations', 'detail', id] as const,
    industries: ['organizations', 'industries'] as const,
    search: (q: string) => ['organizations', 'search', q] as const,
  },
  contacts: {
    all: ['contacts'] as const,
    list: (params: object) => ['contacts', 'list', params] as const,
    detail: (id: number) => ['contacts', 'detail', id] as const,
    search: (q: string, organizationId?: number | null) =>
      ['contacts', 'search', q, organizationId ?? null] as const,
  },
  deals: {
    all: ['deals'] as const,
    list: (params: object) => ['deals', 'list', params] as const,
    detail: (id: number) => ['deals', 'detail', id] as const,
  },
  activities: {
    all: ['activities'] as const,
    timeline: (scope: { contactId?: number; dealId?: number }) =>
      ['activities', 'timeline', scope] as const,
  },
  pipeline: ['pipeline'] as const,
  dashboard: ['dashboard'] as const,
  /** The mode and its session, set up once. Signing out keeps it, and drops every other key. */
  authConfig: ['auth', 'config'] as const,
  /** The person signed in. */
  me: ['auth', 'me'] as const,
  /** The search in the top bar. */
  search: (q: string) => ['search', q] as const,
};

type Area =
  'organizations' | 'contacts' | 'deals' | 'activities' | 'pipeline' | 'dashboard' | 'search';

/**
 * Which areas each change refreshes. A change in one feature often shows in others. Every change to
 * an organization, contact or deal refreshes the search in the top bar, which shows their names,
 * organizations, industries and stages. An activity shows in none of them.
 */
export const refreshes = {
  organizationSaved: ['organizations', 'contacts', 'deals', 'pipeline', 'search'],
  organizationDeleted: ['organizations', 'contacts', 'deals', 'pipeline', 'search'],
  contactSaved: ['contacts', 'organizations', 'deals', 'activities', 'dashboard', 'search'],
  contactDeleted: [
    'contacts',
    'organizations',
    'deals',
    'activities',
    'dashboard',
    'pipeline',
    'search',
  ],
  dealSaved: [
    'deals',
    'pipeline',
    'dashboard',
    'activities',
    'contacts',
    'organizations',
    'search',
  ],
  dealDeleted: [
    'deals',
    'pipeline',
    'dashboard',
    'activities',
    'contacts',
    'organizations',
    'search',
  ],
  dealMoved: ['deals', 'pipeline', 'dashboard', 'activities', 'contacts', 'search'],
  activitySaved: ['activities', 'dashboard', 'deals', 'contacts'],
  activityDeleted: ['activities', 'dashboard', 'deals', 'contacts'],
} satisfies Record<string, Area[]>;

export function refresh(queryClient: QueryClient, areas: readonly Area[]) {
  return Promise.all(areas.map((area) => queryClient.invalidateQueries({ queryKey: [area] })));
}
