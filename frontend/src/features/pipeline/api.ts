import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { keys, refresh, refreshes } from '../../api/keys';
import { notifyError, notifySaved } from '../../lib/notify';
import type { DealChanged } from '../deals/api';
import { applyMove, type Move, type Pipeline } from './boardState';

export const getPipeline = () => api<Pipeline>('/api/pipeline');

export const moveDeal = (move: Move) =>
  api<DealChanged>(`/api/deals/${move.dealId}/move`, {
    method: 'POST',
    body: { stage: move.stage, before_deal_id: move.beforeDealId },
  });

export function usePipeline() {
  return useQuery({ queryKey: keys.pipeline, queryFn: getPipeline });
}

export const MOVE_FAILED = 'Couldn’t move the deal. Try again.';

/**
 * Moves a card on the board at once, then saves the move.
 * If saving fails, the board goes back to how it was before this move.
 */
export function useMoveDeal() {
  const queryClient = useQueryClient();
  // The callbacks are on the mutation itself, so each of several quick moves gets its own.
  const mutation = useMutation({
    mutationFn: ({ move }: { move: Move; snapshot: Pipeline }) => moveDeal(move),
    onSuccess: (deal) => {
      if (deal.new_customer) notifySaved(`${deal.new_customer.name} is now a customer.`);
    },
    onError: (_error, { snapshot }) => {
      queryClient.setQueryData(keys.pipeline, snapshot);
      notifyError(MOVE_FAILED);
    },
    onSettled: () => refresh(queryClient, refreshes.dealMoved),
  });

  return (move: Move): boolean => {
    const snapshot = queryClient.getQueryData<Pipeline>(keys.pipeline);
    if (!snapshot) return false;
    // A refetch that started before the move would bring the old board back.
    void queryClient.cancelQueries({ queryKey: keys.pipeline });
    queryClient.setQueryData(keys.pipeline, applyMove(snapshot, move));
    mutation.mutate({ move, snapshot });
    return true;
  };
}
