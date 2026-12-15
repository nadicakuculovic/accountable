import { describe, expect, it } from 'vitest';
import {
  CLOSED_STAGES,
  OPEN_STAGES,
  STAGE_KEYS,
  STATUSES,
  isClosed,
  isOpen,
  stage,
  status,
  usualProbability,
  type StageKey,
  type Status,
} from './stages';

describe('stages', () => {
  it('are in pipeline order with their usual probabilities', () => {
    expect(STAGE_KEYS).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']);
    expect(STAGE_KEYS.map(usualProbability)).toEqual([5, 20, 40, 70, 100, 0]);
  });

  it('are open or closed', () => {
    expect(OPEN_STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation']);
    expect(CLOSED_STAGES).toEqual(['won', 'lost']);
    expect(STAGE_KEYS.filter(isOpen)).toEqual(OPEN_STAGES);
    expect(STAGE_KEYS.filter(isClosed)).toEqual(CLOSED_STAGES);
  });

  it('refuse a stage or status the app does not know', () => {
    expect(() => stage('archived' as StageKey)).toThrow('Unknown stage: archived');
    expect(() => status('prospect' as Status)).toThrow('Unknown status: prospect');
  });

  it('name each status', () => {
    expect(STATUSES.map((item) => status(item.key).name)).toEqual([
      'Lead',
      'Qualified',
      'Customer',
    ]);
  });

  // The colors are tokens, so they follow the mode. jsdom can't resolve var(), so this
  // checks the names; tokens.test.ts checks their values.
  it('use the color tokens from 3.7 of the spec', () => {
    const colors = Object.fromEntries(
      STAGE_KEYS.map((key) => {
        const { fill, onFill, shade, tint } = stage(key);
        return [key, [fill, onFill, shade, tint]];
      }),
    );
    expect(colors).toEqual({
      new: ['var(--slate)', 'var(--white)', 'var(--slate-ink)', 'var(--slate-tint)'],
      qualified: [
        'var(--marigold)',
        'var(--midnight)',
        'var(--marigold-ink)',
        'var(--marigold-tint)',
      ],
      proposal: ['var(--cerulean)', 'var(--white)', 'var(--cerulean-ink)', 'var(--cerulean-tint)'],
      negotiation: ['var(--coral)', 'var(--midnight)', 'var(--coral-ink)', 'var(--coral-tint)'],
      won: ['var(--sea-green)', 'var(--midnight)', 'var(--sea-green-ink)', 'var(--sea-green-tint)'],
      lost: ['var(--raspberry)', 'var(--white)', 'var(--raspberry-ink)', 'var(--raspberry-tint)'],
    });
  });

  it('give statuses the brand order: Customer Sea Green, Qualified Marigold, Lead Coral', () => {
    const colors = Object.fromEntries(STATUSES.map((s) => [s.key, [s.fill, s.shade, s.tint]]));
    expect(colors).toEqual({
      customer: ['var(--sea-green)', 'var(--sea-green-ink)', 'var(--sea-green-tint)'],
      qualified: ['var(--marigold)', 'var(--marigold-ink)', 'var(--marigold-tint)'],
      lead: ['var(--coral)', 'var(--coral-ink)', 'var(--coral-tint)'],
    });
  });
});
