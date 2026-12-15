import dayjs from 'dayjs';
import { money } from '../../lib/format';
import type { Month } from './api';

export const GRID = 'var(--grid)';
export const LINE = 'var(--chart-line)';
export const FILL = 'var(--sea-green)';
export const CROSSHAIR = 'var(--chart-crosshair)';

export const AXIS_TICK = {
  fontSize: 11.5,
  fontWeight: 500,
  fill: 'var(--slate-ink)',
  fontFamily: 'var(--mantine-font-family)',
};
export const AXIS_NUM = {
  fontSize: 11,
  fill: 'var(--slate-ink)',
  fontFamily: 'var(--mantine-font-family-monospace)',
  letterSpacing: '-0.02em',
};

export type MonthPoint = Month & { label: string; title: string };

/** "Jul" for the axis and "Jul 2026" for the tooltip, as in the mockup. The current month is "to date". */
export function monthPoints(monthly: Month[]): MonthPoint[] {
  return monthly.map((month, index) => {
    const day = dayjs(month.month);
    const toDate = index === monthly.length - 1 ? ', to date' : '';
    return { ...month, label: day.format('MMM'), title: `${day.format('MMM YYYY')}${toDate}` };
  });
}

/** The same figures as a table, for screen readers. */
export function MonthTable({ caption, points }: { caption: string; points: MonthPoint[] }) {
  return (
    <table className="visually-hidden">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Month</th>
          <th scope="col">Revenue won</th>
          <th scope="col">Deals won</th>
        </tr>
      </thead>
      <tbody>
        {points.map((point) => (
          <tr key={point.month}>
            <th scope="row">{point.title}</th>
            <td>{money(point.revenue_won)}</td>
            <td>{point.deals_won}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
