import { status, type Status } from '../lib/stages';

export function StatusBadge({ value }: { value: Status }) {
  const info = status(value);
  return (
    <span className="tag" style={{ background: info.tint, color: info.shade }}>
      {info.name}
    </span>
  );
}
