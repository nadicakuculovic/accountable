import { Link } from 'react-router';
import { StageBadge } from '../../components/StageBadge';
import { money } from '../../lib/format';
import { useDeals } from './api';
import { CloseDate } from './DealsPage';

/** The deals of an organization or a main contact, for their pages. */
export function DealList({
  filter,
}: {
  filter: { organization_id: number } | { contact_id: number };
}) {
  const params = { ...filter, sort: 'close_date', order: 'desc', page_size: 100 };
  const query = useDeals(params);
  const deals = query.data?.items ?? [];
  if (query.isLoading) return <p className="muted">Loading deals…</p>;
  if (deals.length === 0) return <p className="serif empty-line">No deals yet</p>;
  return (
    <table className="mini-table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Stage</th>
          <th style={{ textAlign: 'right' }}>Value</th>
          <th>Close date</th>
        </tr>
      </thead>
      <tbody>
        {deals.map((deal) => (
          <tr key={deal.id}>
            <td>
              <Link to={`/deals/${deal.id}`} className="strong-link">
                {deal.name}
              </Link>
            </td>
            <td>
              <StageBadge value={deal.stage} />
            </td>
            <td className="num" style={{ textAlign: 'right' }}>
              {money(deal.value)}
            </td>
            <td>
              <CloseDate deal={deal} />
            </td>
          </tr>
        ))}
      </tbody>
      {query.data && query.data.total > deals.length ? (
        <caption className="muted">
          Showing {deals.length} of {query.data.total}
        </caption>
      ) : null}
    </table>
  );
}
