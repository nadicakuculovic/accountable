import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { STAGES, STATUSES } from '../lib/stages';
import { FollowUpBadge } from './FollowUpBadge';
import { LateBadge } from './LateBadge';
import { StageBadge } from './StageBadge';
import { StatusBadge } from './StatusBadge';

const TODAY = '2026-12-11'; // a Friday

// The text color the badge sets. jsdom can't resolve the color tokens, so read it as set.
const ink = (element: HTMLElement) => element.style.color;

describe('FollowUpBadge', () => {
  it('shows an overdue follow-up in Raspberry', () => {
    render(<FollowUpBadge date="2026-12-08" today={TODAY} />);
    expect(ink(screen.getByText('3 days overdue'))).toBe('var(--raspberry-ink)');
  });

  it('shows a follow-up due in the next 7 days in Cerulean, by weekday', () => {
    render(<FollowUpBadge date="2026-12-17" today={TODAY} />);
    expect(ink(screen.getByText('Thursday'))).toBe('var(--cerulean-ink)');
  });

  it('shows a later follow-up in Slate, with its date', () => {
    render(<FollowUpBadge date="2026-12-21" today={TODAY} />);
    expect(ink(screen.getByText('Due Dec 21'))).toBe('var(--slate-ink)');
  });

  it('shows a done follow-up as Done in Sea Green, whatever its date', () => {
    render(<FollowUpBadge date="2026-12-08" today={TODAY} done />);
    expect(ink(screen.getByText('Done'))).toBe('var(--sea-green-ink)');
    expect(screen.queryByText(/overdue/)).not.toBeInTheDocument();
  });
});

describe('LateBadge', () => {
  it('says Late in Raspberry', () => {
    render(<LateBadge />);
    expect(ink(screen.getByText('Late'))).toBe('var(--raspberry-ink)');
  });
});

describe('StageBadge', () => {
  it("shows each stage's name in its shade, on its tint", () => {
    for (const info of STAGES) {
      const { unmount } = render(<StageBadge value={info.key} />);
      const badge = screen.getByText(info.name);
      expect(ink(badge)).toBe(info.shade);
      expect(badge.style.background).toBe(info.tint);
      unmount();
    }
  });
});

describe('StatusBadge', () => {
  it("shows each status's name in its shade, on its tint", () => {
    for (const info of STATUSES) {
      const { unmount } = render(<StatusBadge value={info.key} />);
      const badge = screen.getByText(info.name);
      expect(ink(badge)).toBe(info.shade);
      expect(badge.style.background).toBe(info.tint);
      unmount();
    }
  });
});
