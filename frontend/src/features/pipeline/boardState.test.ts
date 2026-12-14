import { describe, expect, it } from 'vitest';
import type { StageKey } from '../../lib/stages';
import {
  applyMove,
  arrangement,
  expectedRevenue,
  moveFor,
  place,
  totals,
  type Card,
  type Pipeline,
} from './boardState';

// The same cases as ROUNDING_CASES in backend/tests/test_deals.py (B5).
const ROUNDING_CASES: [number, number, number][] = [
  [2025, 50, 1013],
  [1, 50, 1],
  [50, 5, 3],
  [30, 5, 2],
  [333, 15, 50],
  [12500, 40, 5000],
  [0, 70, 0],
];

function card(
  id: number,
  stage: StageKey,
  value: number,
  probability: number,
  closeDate: string | null = '2027-01-15',
): Card {
  return {
    id,
    name: `Deal ${id}`,
    organization_name: 'Northwind',
    stage,
    value,
    probability,
    close_date: closeDate,
    is_late: false,
  };
}

function board(cards: Card[]): Pipeline {
  const stages: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
  const columns = stages.map((stage) => {
    const own = cards.filter((c) => c.stage === stage);
    return { stage, ...totals(own), cards: own };
  });
  return {
    today: '2026-12-11',
    columns,
    open: totals(cards.filter((c) => c.stage !== 'won' && c.stage !== 'lost')),
  };
}

const column = (b: Pipeline, stage: StageKey) => b.columns.find((c) => c.stage === stage)!;
const ids = (b: Pipeline, stage: StageKey) => column(b, stage).cards.map((c) => c.id);

const sample = () =>
  board([
    card(1, 'new', 10000, 5),
    card(2, 'new', 20000, 5),
    card(3, 'new', 30000, 5),
    card(4, 'proposal', 54000, 40),
    card(5, 'proposal', 12000, 40, '2026-12-01'),
  ]);

describe('moving cards', () => {
  it('moves within a column', () => {
    const b = sample();
    const items = place(arrangement(b), 3, 'new', 0);
    expect(items.new).toEqual([3, 1, 2]);
    expect(moveFor(b, items, 3)).toEqual({ dealId: 3, stage: 'new', beforeDealId: 1 });
  });

  it('sends null for before_deal_id at the bottom of a column', () => {
    const b = sample();
    expect(moveFor(b, place(arrangement(b), 1, 'new', 3), 1)).toEqual({
      dealId: 1,
      stage: 'new',
      beforeDealId: null,
    });
  });

  it('moves across columns, into the middle and into an empty column', () => {
    const b = sample();
    expect(moveFor(b, place(arrangement(b), 2, 'proposal', 1), 2)).toEqual({
      dealId: 2,
      stage: 'proposal',
      beforeDealId: 5,
    });
    const items = place(arrangement(b), 2, 'negotiation', 0);
    expect(items.negotiation).toEqual([2]);
    expect(items.new).toEqual([1, 3]);
    expect(moveFor(b, items, 2)).toEqual({ dealId: 2, stage: 'negotiation', beforeDealId: null });
  });

  it('is no move when the card ends where it started', () => {
    const b = sample();
    expect(moveFor(b, place(arrangement(b), 2, 'new', 1), 2)).toBeNull();
  });

  it('applies a move in the same order the server will have', () => {
    const b = sample();
    const moved = applyMove(b, { dealId: 2, stage: 'proposal', beforeDealId: 5 });
    expect(ids(moved, 'new')).toEqual([1, 3]);
    expect(ids(moved, 'proposal')).toEqual([4, 2, 5]);
    expect(ids(applyMove(b, { dealId: 1, stage: 'new', beforeDealId: null }), 'new')).toEqual([
      2, 3, 1,
    ]);
  });
});

describe('a stage change on the board', () => {
  it("takes the new stage's usual probability", () => {
    const moved = applyMove(sample(), { dealId: 1, stage: 'negotiation', beforeDealId: null });
    expect(column(moved, 'negotiation').cards[0]).toMatchObject({
      stage: 'negotiation',
      probability: 70,
    });
  });

  it('keeps the probability when the card stays in its column', () => {
    const b = board([card(1, 'new', 10000, 33), card(2, 'new', 10000, 5)]);
    expect(
      column(applyMove(b, { dealId: 1, stage: 'new', beforeDealId: null }), 'new').cards[1]
        .probability,
    ).toBe(33);
  });

  it('sets the close date to today on Won or Lost, and drops the Late badge', () => {
    const b = sample();
    expect(column(b, 'proposal').cards[1].close_date).toBe('2026-12-01');
    const won = applyMove(
      {
        ...b,
        columns: b.columns.map((c) => ({
          ...c,
          cards: c.cards.map((x) => (x.id === 5 ? { ...x, is_late: true } : x)),
        })),
      },
      { dealId: 5, stage: 'won', beforeDealId: null },
    );
    expect(column(won, 'won').cards[0]).toMatchObject({
      close_date: '2026-12-11',
      is_late: false,
      probability: 100,
    });
  });

  it('shows the Late badge when a closed deal with a past close date reopens', () => {
    const b = board([card(1, 'lost', 10000, 0, '2026-12-05')]);
    expect(
      column(applyMove(b, { dealId: 1, stage: 'qualified', beforeDealId: null }), 'qualified')
        .cards[0],
    ).toMatchObject({
      is_late: true,
      close_date: '2026-12-05',
      probability: 20,
    });
  });
});

describe('totals', () => {
  it.each(ROUNDING_CASES)('rounds %i at %i%% to %i, half up', (value, probability, expected) => {
    expect(expectedRevenue(value, probability)).toBe(expected);
    expect(totals([card(1, 'new', value, probability)]).expected_revenue).toBe(expected);
  });

  it('rounds a column once, on the sum', () => {
    // Each deal alone rounds to $1; together they make exactly $1.
    expect(totals([card(1, 'new', 1, 50), card(2, 'new', 1, 50)])).toEqual({
      count: 2,
      value: 2,
      expected_revenue: 1,
    });
  });

  it('updates the column and board totals after a move', () => {
    const b = board(
      ROUNDING_CASES.map(([value, probability], index) =>
        card(index + 1, 'proposal', value, probability),
      ),
    );
    expect(column(b, 'proposal')).toMatchObject({ count: 7, value: 14939, expected_revenue: 6067 });
    expect(b.open).toEqual({ count: 7, value: 14939, expected_revenue: 6067 });

    const moved = applyMove(b, { dealId: 1, stage: 'won', beforeDealId: null });
    expect(column(moved, 'proposal')).toMatchObject({
      count: 6,
      value: 12914,
      expected_revenue: 5054,
    });
    expect(column(moved, 'won')).toMatchObject({ count: 1, value: 2025, expected_revenue: 2025 });
    expect(moved.open).toEqual({ count: 6, value: 12914, expected_revenue: 5054 });

    const toNew = applyMove(b, { dealId: 6, stage: 'new', beforeDealId: null });
    expect(column(toNew, 'new')).toMatchObject({ count: 1, value: 12500, expected_revenue: 625 });
    expect(toNew.open).toEqual({ count: 7, value: 14939, expected_revenue: 1692 });
  });
});

describe('undo', () => {
  it('leaves the snapshot exactly as it was', () => {
    const snapshot = sample();
    const copy = structuredClone(snapshot);
    const moved = applyMove(snapshot, { dealId: 2, stage: 'won', beforeDealId: null });
    expect(moved).not.toEqual(snapshot);
    expect(snapshot).toEqual(copy);
    // Unchanged columns are shared, so putting the snapshot back restores every card.
    expect(column(moved, 'qualified')).toBe(column(snapshot, 'qualified'));
  });
});
