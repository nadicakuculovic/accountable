import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Page } from '../../api/client';
import { keys, refresh, refreshes } from '../../api/keys';
import type { Changed } from '../../components/AddedChanged';
import type { StageKey } from '../../lib/stages';

export type Deal = {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: StageKey;
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string | null;
  is_late: boolean;
  position: number;
  furthest_stage: StageKey;
  created_at: string;
  updated_at: string;
};

export type DealDetail = Deal & Changed & { logged_activity_count: number };

export type DealChanged = DealDetail & { new_customer: { id: number; name: string } | null };

export type DealInput = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: StageKey;
  value: number;
  probability: number;
  close_date: string | null;
};

const BASE = '/api/deals';

export const listDeals = (params: Record<string, string | number>) =>
  api<Page<Deal>>(BASE, { params });
export const getDeal = (id: number) => api<DealDetail>(`${BASE}/${id}`);
export const createDeal = (body: DealInput) => api<DealChanged>(BASE, { method: 'POST', body });
export const updateDeal = (id: number, body: Partial<DealInput>) =>
  api<DealChanged>(`${BASE}/${id}`, { method: 'PATCH', body });
export const deleteDeal = (id: number) => api<void>(`${BASE}/${id}`, { method: 'DELETE' });

export function useDeals(params: Record<string, string | number>, enabled = true) {
  return useQuery({
    queryKey: keys.deals.list(params),
    queryFn: () => listDeals(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Turn it off (enabled false) just before deleting the record, so nothing refetches it. */
export function useDeal(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.deals.detail(id),
    queryFn: () => getDeal(id),
    enabled: enabled && Number.isInteger(id),
  });
}

export function useSaveDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Partial<DealInput> }) =>
      id ? updateDeal(id, body) : createDeal(body as DealInput),
    onSuccess: () => refresh(queryClient, refreshes.dealSaved),
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteDeal,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: keys.deals.detail(id) });
      return refresh(queryClient, refreshes.dealDeleted);
    },
  });
}
