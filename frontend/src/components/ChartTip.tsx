import type { ReactNode } from 'react';
import './ChartTip.css';

/**
 * The tooltip for figures on the dashboard and the board: Midnight, a title, then one row per figure.
 * Inside a Mantine Tooltip, give the Tooltip p={0} so this box is the whole tooltip.
 */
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
