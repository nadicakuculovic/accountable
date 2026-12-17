import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { keys } from '../../api/keys';
import type { StageKey } from '../../lib/stages';

export type OrganizationMatch = { id: number; name: string; industry: string | null };
export type ContactMatch = { id: number; name: string; organization_name: string | null };
export type DealMatch = {
  id: number;
  name: string;
  organization_name: string | null;
  stage: StageKey;
};

/** Up to five matches, and how many there are in all. */
export type Group<T> = { items: T[]; total: number };

export type SearchResults = {
  organizations: Group<OrganizationMatch>;
  contacts: Group<ContactMatch>;
  deals: Group<DealMatch>;
};

/** The matches, with the text they're for, so the screen can name it while newer ones load. */
export type Found = SearchResults & { q: string };

export const searchEverything = (q: string) => api<SearchResults>('/api/search', { params: { q } });

/** The matches for q, keeping the last ones while new ones load. Nothing is asked for an empty q. */
export function useSearch(q: string) {
  return useQuery({
    queryKey: keys.search(q),
    queryFn: async (): Promise<Found> => ({ q, ...(await searchEverything(q)) }),
    enabled: q !== '',
    placeholderData: keepPreviousData,
  });
}
