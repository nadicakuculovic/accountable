import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { keys } from '../../api/keys';
import type { StageKey } from '../../lib/stages';
import type { Activity } from '../activities/api';

export type Kpis = {
  revenue_won_this_month: number;
  revenue_won_last_month: number;
  deals_won_this_month: number;
  deals_won_last_month: number;
  open_value: number;
  open_count: number;
  expected_revenue: number;
};

export type Month = { month: string; revenue_won: number; deals_won: number };
export type FunnelStage = { stage: StageKey; value: number; count: number };
export type OpenStage = { stage: StageKey; value: number; expected_revenue: number; count: number };

export type Dashboard = {
  today: string;
  kpis: Kpis;
  monthly: Month[];
  funnel: FunnelStage[];
  open_by_stage: OpenStage[];
  follow_ups: { overdue: Activity[]; due_soon: Activity[] };
  recent_activity: Activity[];
};

export const getDashboard = () => api<Dashboard>('/api/dashboard');

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: getDashboard });
}
