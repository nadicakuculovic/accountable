/** Mirrors backend/accountable/stages.py, and adds which color tokens each stage uses (spec 3.7). */

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type Status = 'lead' | 'qualified' | 'customer';

export type StageInfo = {
  key: StageKey;
  name: string;
  probability: number;
  open: boolean;
  /** The bright fill, for column headers, strips and dots. The same in both modes. */
  fill: string;
  /** The shade for small text: darker than the fill in light mode, lighter in dark mode. */
  shade: string;
  /** The tint, for badge backgrounds. */
  tint: string;
  /** Text color on the fill. The same in both modes. */
  onFill: string;
};

const MIDNIGHT = 'var(--midnight)';
const WHITE = 'var(--white)';

export const STAGES: StageInfo[] = [
  {
    key: 'new',
    name: 'New',
    probability: 5,
    open: true,
    fill: 'var(--slate)',
    shade: 'var(--slate-ink)',
    tint: 'var(--slate-tint)',
    onFill: WHITE,
  },
  {
    key: 'qualified',
    name: 'Qualified',
    probability: 20,
    open: true,
    fill: 'var(--marigold)',
    shade: 'var(--marigold-ink)',
    tint: 'var(--marigold-tint)',
    onFill: MIDNIGHT,
  },
  {
    key: 'proposal',
    name: 'Proposal',
    probability: 40,
    open: true,
    fill: 'var(--cerulean)',
    shade: 'var(--cerulean-ink)',
    tint: 'var(--cerulean-tint)',
    onFill: WHITE,
  },
  {
    key: 'negotiation',
    name: 'Negotiation',
    probability: 70,
    open: true,
    fill: 'var(--coral)',
    shade: 'var(--coral-ink)',
    tint: 'var(--coral-tint)',
    onFill: MIDNIGHT,
  },
  {
    key: 'won',
    name: 'Won',
    probability: 100,
    open: false,
    fill: 'var(--sea-green)',
    shade: 'var(--sea-green-ink)',
    tint: 'var(--sea-green-tint)',
    onFill: MIDNIGHT,
  },
  {
    key: 'lost',
    name: 'Lost',
    probability: 0,
    open: false,
    fill: 'var(--raspberry)',
    shade: 'var(--raspberry-ink)',
    tint: 'var(--raspberry-tint)',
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
  {
    key: 'lead',
    name: 'Lead',
    fill: 'var(--coral)',
    shade: 'var(--coral-ink)',
    tint: 'var(--coral-tint)',
  },
  {
    key: 'qualified',
    name: 'Qualified',
    fill: 'var(--marigold)',
    shade: 'var(--marigold-ink)',
    tint: 'var(--marigold-tint)',
  },
  {
    key: 'customer',
    name: 'Customer',
    fill: 'var(--sea-green)',
    shade: 'var(--sea-green-ink)',
    tint: 'var(--sea-green-tint)',
  },
];

export function status(key: Status): StatusInfo {
  const found = STATUSES.find((item) => item.key === key);
  if (!found) throw new Error(`Unknown status: ${key}`);
  return found;
}
