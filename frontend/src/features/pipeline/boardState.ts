/**
 * The board's instant updates, as pure functions: arrange cards while dragging,
 * work out the move to send, and apply it to the board with fresh totals.
 */
import { isOpen, usualProbability, type StageKey } from '../../lib/stages';

export type Card = {
  id: number;
  name: string;
  organization_name: string | null;
  stage: StageKey;
  value: number;
  probability: number;
  close_date: string | null;
  is_late: boolean;
};

export type Totals = { count: number; value: number; expected_revenue: number };

export type Column = Totals & { stage: StageKey; cards: Card[] };

export type Pipeline = { today: string; columns: Column[]; open: Totals };

/** A card's new place: its column, and the card it now sits above (null at the bottom). */
export type Move = { dealId: number; stage: StageKey; beforeDealId: number | null };

/** The card ids in each column, top to bottom. */
export type Arrangement = Partial<Record<StageKey, number[]>>;

/** Rounded half up, as the backend does it (R9). */
const roundCents = (weighted: number) => Math.floor((weighted + 50) / 100);

export function expectedRevenue(value: number, probability: number): number {
  return roundCents(value * probability);
}

/** Count, value and expected revenue. The expected revenue is rounded once, on the sum. */
export function totals(cards: readonly Card[]): Totals {
  let value = 0;
  let weighted = 0;
  for (const card of cards) {
    value += card.value;
    weighted += card.value * card.probability;
  }
  return { count: cards.length, value, expected_revenue: roundCents(weighted) };
}

/** The open deals across the board. */
export function openTotals(columns: readonly Column[]): Totals {
  return totals(columns.filter((column) => isOpen(column.stage)).flatMap((column) => column.cards));
}

export function arrangement(board: Pipeline): Arrangement {
  return Object.fromEntries(
    board.columns.map((column) => [column.stage, column.cards.map((card) => card.id)]),
  );
}

export function stageOf(items: Arrangement, dealId: number): StageKey | null {
  for (const [stage, ids] of Object.entries(items)) {
    if (ids?.includes(dealId)) return stage as StageKey;
  }
  return null;
}

/** Puts a card at `index` in a column, taking it out of wherever it was. */
export function place(
  items: Arrangement,
  dealId: number,
  stage: StageKey,
  index: number,
): Arrangement {
  const next: Arrangement = {};
  for (const [key, ids] of Object.entries(items) as [StageKey, number[]][]) {
    next[key] = ids.filter((id) => id !== dealId);
  }
  const column = next[stage] ?? [];
  const at = Math.max(0, Math.min(index, column.length));
  next[stage] = [...column.slice(0, at), dealId, ...column.slice(at)];
  return next;
}

/** The move that turns the board into this arrangement, or null if the card didn't move. */
export function moveFor(board: Pipeline, items: Arrangement, dealId: number): Move | null {
  const stage = stageOf(items, dealId);
  if (!stage) return null;
  const ids = items[stage]!;
  const index = ids.indexOf(dealId);
  const beforeDealId = index + 1 < ids.length ? ids[index + 1] : null;
  const before = arrangement(board);
  const fromStage = stageOf(before, dealId);
  if (fromStage === stage) {
    const old = before[stage]!;
    const oldIndex = old.indexOf(dealId);
    const oldBefore = oldIndex + 1 < old.length ? old[oldIndex + 1] : null;
    if (oldBefore === beforeDealId) return null;
  }
  return { dealId, stage, beforeDealId };
}

/**
 * The board after a move, as the server will have it: the new stage's usual probability,
 * today's close date on Won or Lost, the Late badge, and fresh totals.
 * The board passed in is left as it was, so it can be put back if the move fails.
 */
export function applyMove(board: Pipeline, move: Move): Pipeline {
  const from = board.columns.find((column) => column.cards.some((card) => card.id === move.dealId));
  if (!from) return board;
  let card = from.cards.find((c) => c.id === move.dealId)!;
  if (from.stage !== move.stage) {
    const closeDate = isOpen(move.stage) ? card.close_date : board.today;
    card = {
      ...card,
      stage: move.stage,
      probability: usualProbability(move.stage),
      close_date: closeDate,
      is_late: isOpen(move.stage) && closeDate !== null && closeDate < board.today,
    };
  }
  const columns = board.columns.map((column) => {
    if (column.stage !== from.stage && column.stage !== move.stage) return column;
    let cards = column.cards.filter((c) => c.id !== move.dealId);
    if (column.stage === move.stage) {
      const found =
        move.beforeDealId === null ? -1 : cards.findIndex((c) => c.id === move.beforeDealId);
      const at = found < 0 ? cards.length : found;
      cards = [...cards.slice(0, at), card, ...cards.slice(at)];
    }
    return { ...column, ...totals(cards), cards };
  });
  return { ...board, columns, open: openTotals(columns) };
}
