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
};

type Area = 'organizations' | 'contacts' | 'deals' | 'activities' | 'pipeline' | 'dashboard';

/** Which areas each change refreshes. A change in one feature often shows in others. */
export const refreshes = {
  organizationSaved: ['organizations', 'contacts', 'deals', 'pipeline'],
  organizationDeleted: ['organizations', 'contacts', 'deals', 'pipeline'],
  contactSaved: ['contacts', 'organizations', 'deals', 'activities', 'dashboard'],
  contactDeleted: ['contacts', 'organizations', 'deals', 'activities', 'dashboard', 'pipeline'],
  dealSaved: ['deals', 'pipeline', 'dashboard', 'activities', 'contacts', 'organizations'],
  dealDeleted: ['deals', 'pipeline', 'dashboard', 'activities', 'contacts', 'organizations'],
  dealMoved: ['deals', 'pipeline', 'dashboard', 'activities', 'contacts'],
  activitySaved: ['activities', 'dashboard', 'deals', 'contacts'],
  activityDeleted: ['activities', 'dashboard', 'deals', 'contacts'],
} satisfies Record<string, Area[]>;

export function refresh(queryClient: QueryClient, areas: readonly Area[]) {
  return Promise.all(areas.map((area) => queryClient.invalidateQueries({ queryKey: [area] })));
}
