import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AddedChanged, type Changed } from './AddedChanged';

const ALEX = { id: 'alex', name: 'Alex Rivera' };
const JORDAN = { id: 'jordan', name: 'Jordan Lee' };

// Midday in UTC, so the date is the same in any time zone the tests run in.
const CHANGED: Changed = {
  created_at: '2026-12-11T12:00:00Z',
  updated_at: '2026-12-15T12:00:00Z',
  created_by: ALEX,
  updated_by: JORDAN,
};

describe('AddedChanged', () => {
  it('says who added the record and who last changed it, with the dates', () => {
    render(<AddedChanged record={CHANGED} />);
    expect(screen.getByText('Added by Alex Rivera, Dec 11, 2026')).toBeInTheDocument();
    expect(screen.getByText('Last changed by Jordan Lee, Dec 15, 2026')).toBeInTheDocument();
  });

  it('shows both lines when nobody has changed the record since it was added', () => {
    const added = { ...CHANGED, updated_at: CHANGED.created_at, updated_by: ALEX };
    render(<AddedChanged record={added} />);
    expect(screen.getByText('Added by Alex Rivera, Dec 11, 2026')).toBeInTheDocument();
    expect(screen.getByText('Last changed by Alex Rivera, Dec 11, 2026')).toBeInTheDocument();
  });

  it('shows the local date of each time', () => {
    const lateInTheDay = '2026-12-11T23:30:00Z';
    const local = new Date(lateInTheDay).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    render(<AddedChanged record={{ ...CHANGED, created_at: lateInTheDay }} />);
    expect(screen.getByText(`Added by Alex Rivera, ${local}`)).toBeInTheDocument();
  });

  it('on a timeline entry, names both people on one line, without dates', () => {
    render(<AddedChanged record={CHANGED} variant="timeline" />);
    expect(
      screen.getByText('Added by Alex Rivera · Last changed by Jordan Lee'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Dec 1/)).not.toBeInTheDocument();
  });
});
