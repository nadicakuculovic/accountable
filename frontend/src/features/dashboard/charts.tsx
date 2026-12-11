import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import { money } from '../../lib/format';
import type { Month } from './api';

export const GRID = '#E3EAEC';
export const LINE = '#057A5C';
export const FILL = '#06D6A0';
export const SLATE = '#5A7882';

export const AXIS_TICK = { fontSize: 11.5, fontWeight: 500, fill: 'var(--slate-ink)', fontFamily: 'var(--mantine-font-family)' };
export const AXIS_NUM = { fontSize: 11, fill: 'var(--slate-ink)', fontFamily: 'var(--mantine-font-family-monospace)' };

export type MonthPoint = Month & { label: string; title: string };

/** Short labels for the axis and full titles for the tooltip. The current month is "to date". */
export function monthPoints(monthly: Month[]): MonthPoint[] {
  return monthly.map((month, index) => {
    const day = dayjs(month.month);
    const toDate = index === monthly.length - 1 ? ', to date' : '';
    return { ...month, label: day.format('MMM'), title: `${day.format('MMMM YYYY')}${toDate}` };
  });
}

/** The tooltip shared by the charts: Midnight, with the figures in rows. */
export function ChartTip({ title, rows }: { title: string; rows: [string, ReactNode][] }) {
  return (
    <div className="chart-tip">
      <strong>{title}</strong>
      {rows.map(([label, value]) => (
        <span key={label} className="chart-tip-row">
          <span>{label}</span>
          <span className="num">{value}</span>
        </span>
      ))}
    </div>
  );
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
