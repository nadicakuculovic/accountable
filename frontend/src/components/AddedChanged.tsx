import { date } from '../lib/format';
import './AddedChanged.css';

/** A person who added or changed a record, as the API names them. */
export type PersonRef = { id: string; name: string };

/** When a record was added and last changed, and by whom. */
export type Changed = {
  created_at: string;
  updated_at: string;
  created_by: PersonRef;
  updated_by: PersonRef;
};

type Props = {
  record: Changed;
  /** Two dated lines at the end of a record page's details, or one line on a timeline entry. */
  variant?: 'record' | 'timeline';
};

/** The times come from the server in UTC; the page shows the local date. */
const localDate = (time: string) => date(new Date(time));

/** Who added a record and who last changed it. */
export function AddedChanged({ record, variant = 'record' }: Props) {
  const added = record.created_by.name;
  const changed = record.updated_by.name;
  if (variant === 'timeline') {
    return <p className="added-changed-line">{`Added by ${added} · Last changed by ${changed}`}</p>;
  }
  return (
    <div className="added-changed">
      <p>{`Added by ${added}, ${localDate(record.created_at)}`}</p>
      <p>{`Last changed by ${changed}, ${localDate(record.updated_at)}`}</p>
    </div>
  );
}
