import { Link } from 'react-router';
import { IconArrowLeft } from '@tabler/icons-react';

type Props = {
  /** "deal", "contact" or "organization" */
  noun: string;
  backTo: string;
  backLabel: string;
};

export function RecordMissing({ noun, backTo, backLabel }: Props) {
  return (
    <div className="panel state-panel" role="alert">
      <p className="state-text">This {noun} doesn't exist. It may have been deleted.</p>
      <Link to={backTo} className="back-link">
        <IconArrowLeft size={16} stroke={2} aria-hidden />
        {backLabel}
      </Link>
    </div>
  );
}
