import type { ReactNode } from 'react';
import dayjs from 'dayjs';
import { money, plural } from '../../lib/format';
import type { Kpis } from './api';

type Tile = { key: string; label: string; value: string; sub: ReactNode; tone: string };

/** The four figures, as colored tiles. `today` comes from the server, so the months match its clock. */
export function KpiTiles({ kpis, today }: { kpis: Kpis; today: string }) {
  const lastMonth = dayjs(today.slice(0, 7) + '-01')
    .subtract(1, 'month')
    .format('MMMM');
  const tiles: Tile[] = [
    {
      key: 'revenue',
      label: 'Revenue won this month',
      value: money(kpis.revenue_won_this_month),
      sub: (
        <>
          {lastMonth} <span className="num">{money(kpis.revenue_won_last_month)}</span>
        </>
      ),
      tone: 'sea-green',
    },
    {
      key: 'deals',
      label: 'Deals won this month',
      value: String(kpis.deals_won_this_month),
      sub: `${lastMonth} ${kpis.deals_won_last_month}`,
      tone: 'marigold',
    },
    {
      key: 'open',
      label: 'Open pipeline',
      value: money(kpis.open_value),
      sub: `${plural(kpis.open_count, 'open deal')}`,
      tone: 'coral',
    },
    {
      key: 'expected',
      label: 'Expected revenue',
      value: money(kpis.expected_revenue),
      sub: 'Weighted by probability of close',
      tone: 'midnight',
    },
  ];
  return (
    <div className="tiles">
      {tiles.map((tile) => (
        <section
          key={tile.key}
          className={`tile tile-${tile.tone}`}
          aria-label={tile.label}
          data-kpi={tile.key}
        >
          <h2 className="tile-label">{tile.label}</h2>
          <div>
            <p className="tile-value num">{tile.value}</p>
            <p className="tile-sub">{tile.sub}</p>
          </div>
        </section>
      ))}
    </div>
  );
}
