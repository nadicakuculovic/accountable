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

  it('have the fills and text colors from 3.7 of the spec', () => {
    const colors = Object.fromEntries(
      STAGE_KEYS.map((key) => [key, [stage(key).fill, stage(key).onFill, stage(key).shade]]),
    );
    expect(colors).toEqual({
      new: ['#5A7882', '#FFFFFF', '#4F6E78'],
      qualified: ['#FFC145', '#073B4C', '#8A5A00'],
      proposal: ['#118AB2', '#FFFFFF', '#0B6F90'],
      negotiation: ['#F78C6B', '#073B4C', '#A65A3C'],
      won: ['#06D6A0', '#073B4C', '#057A5C'],
      lost: ['#EF476F', '#FFFFFF', '#BE2A52'],
    });
  });

  it('give statuses the brand order: Customer Sea Green, Qualified Marigold, Lead Coral', () => {
    expect(Object.fromEntries(STATUSES.map((s) => [s.key, s.fill]))).toEqual({
      customer: '#06D6A0',
      qualified: '#FFC145',
      lead: '#F78C6B',
    });
  });
});
