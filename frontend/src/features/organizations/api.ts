import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Page } from '../../api/client';
import { keys, refresh, refreshes } from '../../api/keys';
import type { Changed } from '../../components/AddedChanged';
import type { OptionGroup } from '../../components/RecordSelect';

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
  created_at: string;
  updated_at: string;
};

/** One organization, with who added and last changed it. */
export type OrganizationDetail = Organization & Changed;

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};

const BASE = '/api/organizations';

export const listOrganizations = (params: Record<string, string | number>) =>
  api<Page<Organization>>(BASE, { params });
export const getOrganization = (id: number) => api<OrganizationDetail>(`${BASE}/${id}`);
export const createOrganization = (body: OrganizationInput) =>
  api<Organization>(BASE, { method: 'POST', body });
export const updateOrganization = (id: number, body: Partial<OrganizationInput>) =>
  api<Organization>(`${BASE}/${id}`, { method: 'PATCH', body });
export const deleteOrganization = (id: number) => api<void>(`${BASE}/${id}`, { method: 'DELETE' });
export const listIndustries = () => api<string[]>(`${BASE}/industries`);

export async function searchOrganizations(q: string): Promise<OptionGroup[]> {
  const page = await listOrganizations({ q, page_size: 25 });
  return [
    { group: '', items: page.items.map((org) => ({ value: String(org.id), label: org.name })) },
  ];
}

export function useOrganizations(params: Record<string, string | number>) {
  return useQuery({
    queryKey: keys.organizations.list(params),
    queryFn: () => listOrganizations(params),
    placeholderData: keepPreviousData,
  });
}

/** Turn it off (enabled false) just before deleting the record, so nothing refetches it. */
export function useOrganization(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.organizations.detail(id),
    queryFn: () => getOrganization(id),
    enabled: enabled && Number.isInteger(id),
  });
}

export function useIndustries(enabled = true) {
  return useQuery({ queryKey: keys.organizations.industries, queryFn: listIndustries, enabled });
}

export function useSaveOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Partial<OrganizationInput> }) =>
      id ? updateOrganization(id, body) : createOrganization(body as OrganizationInput),
    onSuccess: () => refresh(queryClient, refreshes.organizationSaved),
  });
}

export function useDeleteOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteOrganization,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: keys.organizations.detail(id) });
      return refresh(queryClient, refreshes.organizationDeleted);
    },
  });
}
