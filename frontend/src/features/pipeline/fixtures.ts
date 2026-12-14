import type { StageKey } from '../../lib/stages';
import type { Card, Column, Pipeline } from './boardState';

export const TODAY = '2026-12-11';

export function card(id: number, name: string, stage: StageKey, fields: Partial<Card> = {}): Card {
  return {
    id,
    name,
    organization_name: 'Halden Outdoor',
    stage,
    value: 10000,
    probability: 5,
    close_date: '2027-01-20',
    is_late: false,
    ...fields,
  };
}

export const SKI_RACKS = card(1, 'Ski racks', 'new');
export const TRAIL_CAMERAS = card(2, 'Trail cameras', 'qualified', {
  value: 40000,
  probability: 20,
  close_date: '2026-12-01',
  is_late: true,
});
export const DOCK_SCHEDULING = card(3, 'Dock scheduling', 'qualified', {
  organization_name: null,
  value: 20000,
  probability: 20,
  close_date: '2027-02-01',
});
export const FLEET_TELEMATICS = card(4, 'Fleet telematics', 'negotiation', {
  organization_name: 'Harrow & Pike Logistics',
  value: 50000,
  probability: 70,
  close_date: null,
});
export const CABIN_BOOKING = card(5, 'Cabin booking', 'won', {
  organization_name: 'Pine Lodge',
  value: 30000,
  probability: 100,
  close_date: '2026-12-05',
});

const NO_TOTALS = { count: 0, value: 0, expected_revenue: 0 };

function column(stage: StageKey, cards: Card[], totals = NO_TOTALS): Column {
  return { stage, cards, ...totals };
}

/**
 * A small board, with Proposal and Lost empty. The totals are worked out by hand:
 * expected revenue is each deal's value times its probability.
 */
export const PIPELINE: Pipeline = {
  today: TODAY,
  columns: [
    column('new', [SKI_RACKS], { count: 1, value: 10000, expected_revenue: 500 }),
    column('qualified', [TRAIL_CAMERAS, DOCK_SCHEDULING], {
      count: 2,
      value: 60000,
      expected_revenue: 12000,
    }),
    column('proposal', []),
    column('negotiation', [FLEET_TELEMATICS], { count: 1, value: 50000, expected_revenue: 35000 }),
    column('won', [CABIN_BOOKING], { count: 1, value: 30000, expected_revenue: 30000 }),
    column('lost', []),
  ],
  open: { count: 4, value: 120000, expected_revenue: 47500 },
};

export const EMPTY_PIPELINE: Pipeline = {
  today: TODAY,
  columns: PIPELINE.columns.map((full) => column(full.stage, [])),
  open: NO_TOTALS,
};
