import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type Page } from '../../api/client';
import { keys, refresh, refreshes } from '../../api/keys';
import type { Changed } from '../../components/AddedChanged';
import type { StageKey } from '../../lib/stages';

export type LoggedType = 'note' | 'call' | 'email';

export type Activity = {
  id: number;
  type: LoggedType | 'stage_change';
  description: string;
  occurred_at: string;
  logged_on: 'contact' | 'deal';
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  follow_up_date: string | null;
  done: boolean;
  from_stage: StageKey | null;
  to_stage: StageKey | null;
  created_at: string;
  updated_at: string;
};

/** An entry on a timeline, with who added and last changed it. */
export type TimelineActivity = Activity & Changed;

export type ActivityInput = {
  logged_on: 'contact' | 'deal';
  contact_id?: number;
  deal_id?: number | null;
  type: LoggedType;
  description: string;
  occurred_at?: string;
  follow_up_date: string | null;
};

export type ActivityUpdate = Partial<{
  type: LoggedType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  deal_id: number | null;
}>;

/** Whose timeline: a contact's, or a deal's (with its main contact, for the form's note). */
export type TimelineScope =
  | { kind: 'contact'; contactId: number }
  | { kind: 'deal'; dealId: number; mainContact: { id: number; name: string } | null };

const BASE = '/api/activities';

export const listTimeline = (scope: TimelineScope, page: number) =>
  api<Page<TimelineActivity>>(BASE, {
    params:
      scope.kind === 'contact'
        ? { contact_id: scope.contactId, page }
        : { deal_id: scope.dealId, page },
  });
export const logActivity = (body: ActivityInput) => api<Activity>(BASE, { method: 'POST', body });
export const updateActivity = (id: number, body: ActivityUpdate) =>
  api<Activity>(`${BASE}/${id}`, { method: 'PATCH', body });
export const deleteActivity = (id: number) => api<void>(`${BASE}/${id}`, { method: 'DELETE' });

function timelineKey(scope: TimelineScope) {
  return keys.activities.timeline(
    scope.kind === 'contact' ? { contactId: scope.contactId } : { dealId: scope.dealId },
  );
}

/** A timeline, newest first, 50 entries at a time. */
export function useTimeline(scope: TimelineScope) {
  return useInfiniteQuery({
    queryKey: timelineKey(scope),
    queryFn: ({ pageParam }) => listTimeline(scope, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.page_size < last.total ? last.page + 1 : undefined,
  });
}

export function useLogActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logActivity,
    onSuccess: () => refresh(queryClient, refreshes.activitySaved),
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ActivityUpdate }) => updateActivity(id, body),
    onSuccess: () => refresh(queryClient, refreshes.activitySaved),
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteActivity,
    onSuccess: () => refresh(queryClient, refreshes.activityDeleted),
  });
}
