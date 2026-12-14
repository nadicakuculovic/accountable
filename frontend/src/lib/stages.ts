/** Mirrors backend/accountable/stages.py, and adds each stage's colors (spec 3.7). */

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type Status = 'lead' | 'qualified' | 'customer';

export type StageInfo = {
  key: StageKey;
  name: string;
  probability: number;
  open: boolean;
  /** The bright fill, for column headers, strips and dots. */
  fill: string;
  /** The darker shade, for small text on light backgrounds. */
  shade: string;
  /** The light tint, for badge backgrounds. */
  tint: string;
  /** Text color on the fill. */
  onFill: string;
};

const MIDNIGHT = '#073B4C';
const WHITE = '#FFFFFF';

export const STAGES: StageInfo[] = [
  {
    key: 'new',
    name: 'New',
    probability: 5,
    open: true,
    fill: '#5A7882',
    shade: '#4F6E78',
    tint: '#EBEFF0',
    onFill: WHITE,
  },
  {
    key: 'qualified',
    name: 'Qualified',
    probability: 20,
    open: true,
    fill: '#FFC145',
    shade: '#8A5A00',
    tint: '#FFF8E9',
    onFill: MIDNIGHT,
  },
  {
    key: 'proposal',
    name: 'Proposal',
    probability: 40,
    open: true,
    fill: '#118AB2',
    shade: '#0B6F90',
    tint: '#E2F1F6',
    onFill: WHITE,
  },
  {
    key: 'negotiation',
    name: 'Negotiation',
    probability: 70,
    open: true,
    fill: '#F78C6B',
    shade: '#A65A3C',
    tint: '#FEF1ED',
    onFill: MIDNIGHT,
  },
  {
    key: 'won',
    name: 'Won',
    probability: 100,
    open: false,
    fill: '#06D6A0',
    shade: '#057A5C',
    tint: '#E1FAF4',
    onFill: MIDNIGHT,
  },
  {
    key: 'lost',
    name: 'Lost',
    probability: 0,
    open: false,
    fill: '#EF476F',
    shade: '#BE2A52',
    tint: '#FDE9EE',
    onFill: WHITE,
  },
];

export const STAGE_KEYS = STAGES.map((stage) => stage.key);
export const OPEN_STAGES = STAGES.filter((stage) => stage.open).map((stage) => stage.key);
export const CLOSED_STAGES = STAGES.filter((stage) => !stage.open).map((stage) => stage.key);
export const FUNNEL_STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won'];

const byKey = new Map(STAGES.map((stage) => [stage.key, stage]));

export function stage(key: StageKey): StageInfo {
  const found = byKey.get(key);
  if (!found) throw new Error(`Unknown stage: ${key}`);
  return found;
}

export function usualProbability(key: StageKey): number {
  return stage(key).probability;
}

export function isOpen(key: StageKey): boolean {
  return stage(key).open;
}

export function isClosed(key: StageKey): boolean {
  return !stage(key).open;
}

export type StatusInfo = { key: Status; name: string; fill: string; shade: string; tint: string };

/** The brand's order for three things side by side: Sea Green, Marigold, Coral. */
export const STATUSES: StatusInfo[] = [
  { key: 'lead', name: 'Lead', fill: '#F78C6B', shade: '#A65A3C', tint: '#FEF1ED' },
  { key: 'qualified', name: 'Qualified', fill: '#FFC145', shade: '#8A5A00', tint: '#FFF8E9' },
  { key: 'customer', name: 'Customer', fill: '#06D6A0', shade: '#057A5C', tint: '#E1FAF4' },
];

export function status(key: Status): StatusInfo {
  const found = STATUSES.find((item) => item.key === key);
  if (!found) throw new Error(`Unknown status: ${key}`);
  return found;
}
